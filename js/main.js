// נקודת הכניסה: מחברת בין בחירת המקום, משיכת הנתונים והציור
import {REFRESH_MS} from './config.js?v=202612162050';
import {$, esc, clockNow} from './dom.js?v=202612162050';
import {geocode, fetchWeather} from './api.js?v=202612162050';
import {radarForecast} from './radar-source.js?v=202612162050';
import {renderLegend, renderNow, renderRain, renderHours, renderDays} from './render.js?v=202612162050';
import {skyNow, isDaylight} from './sky.js?v=202612162050';
import {initScene, scene} from './scene.js?v=202612162050';
import {buddy} from './buddy.js?v=202612162050';
import {locate, stopLocating, canLocate} from './locate.js?v=202612162050';
import {lastPlace, savePlace, linkedPlace} from './place.js?v=202612162050';
import {checkUpdate} from './update.js?v=202612162050';

const WEATHER_PARTS = ['nowCard', 'hTitle', 'hours', 'dTitle', 'days'];   // מוצגים רק כשיש תחזית מודל
const CLOUDY = 3, RETURN_MS = 60_000;   // חזרה ללשונית: מרעננים רק אם עברה דקה
let current = null, timer = null;
let shown = null;             // מה שעל המסך: {place, at}
let runs = 0, searches = 0;   // מונים: תשובה שהגיעה אחרי בקשה חדשה יותר נזרקת

// ---- שורת המצב ----
function setStatus(text, {busy = false, showRefresh = false, link = null} = {}){
  $('status').innerHTML = (busy ? '<span class="spin"></span>' : '') + `<span>${esc(text)}`
    + (link ? ` · <a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.text)}</a>` : '') + '</span>'
    + (showRefresh ? '<button type="button" class="ghost" id="rf">רענון</button>' : '');
  if (showRefresh) $('rf').onclick = () => refresh(true);
}

function statusOf(place){
  const acc = place.gps && place.acc ? ` · דיוק המיקום כ־${place.acc >= 1000 ? (place.acc / 1000).toFixed(1) + ' ק"מ' : place.acc + ' מ\''}` : '';
  return `עודכן ב־${clockNow()} · מתרענן כל 5 דקות${acc}`;
}

const mapLink = place => place.gps ? {href: `https://www.google.com/maps?q=${place.lat},${place.lon}`, text: 'איפה זה במפה?'} : null;

// ---- משיכה וציור ----
const value = r => r.status === 'fulfilled' ? r.value : null;

async function run(place){
  const mine = ++runs;
  current = place; clearTimeout(timer);
  $('choices').innerHTML = '';
  setStatus(`בודק את ${place.name}…`, {busy: true});

  const [R, W] = (await Promise.allSettled([radarForecast(place.lat, place.lon), fetchWeather(place.lat, place.lon)])).map(value);
  if (mine !== runs) return;
  timer = setTimeout(() => refresh(), REFRESH_MS);
  if (!R && !W){ showFailure(place); return; }

  show(place, R, W);
  shown = {place, at: Date.now(), clock: clockNow()};
  setStatus(statusOf(place), {showRefresh: true, link: mapLink(place)});
  savePlace(place);
}

const samePlace = (a, b) => a.name === b.name && Math.hypot(a.lat - b.lat, a.lon - b.lon) < .02;

// אין נתונים בכלל: אותו מקום – הנתונים הקודמים נשארים, עם השעה שלהם. מקום אחר – לא משאירים נתונים של מישהו אחר
function showFailure(place){
  const keep = shown && samePlace(shown.place, place);
  if (!keep){
    shown = null;
    for (const id of [...WEATHER_PARTS, 'out']) $(id).classList.add('hide');
    setHint(`אין כרגע נתונים ל${place.name}.`);
  }
  setStatus(`לא הצלחתי למשוך נתונים. ${keep ? `מוצגים הנתונים מ־${shown.clock}. ` : ''}בדקו את החיבור לאינטרנט, אנסה שוב בעוד 5 דקות.`, {showRefresh: true});
}

function setHint(text){ $('hint').textContent = text; $('hint').classList.remove('hide'); }

// R: מכ"ם, W: תחזית מודל. אחד מהם יכול להיות null
function show(place, R, W){
  const rs = renderRain(R, W ? W.leads : [null, null, null]);
  const sky = skyNow(W ? W.current.weather_code : CLOUDY, rs), isDay = W ? W.current.is_day : isDaylight(place.lat, place.lon, Date.now());
  scene(sky.kind, isDay);
  buddy(W, rs, sky, isDay);
  for (const id of WEATHER_PARTS) $(id).classList.toggle('hide', !W);
  if (W){ renderNow(place, W, sky); renderHours(W, sky); renderDays(W); $('hint').classList.add('hide'); }
  else setHint(`${place.name}: אין כרגע טמפרטורה ותחזית לשעות הבאות. הגשם בחצי השעה הקרובה הוא לפי המכ"ם.`);
  $('out').classList.remove('hide');
}

// ---- בחירת מקום ----
async function onSearch(e){
  e.preventDefault();
  const q = $('q').value.trim();
  if (!q) return;
  const mine = ++searches;
  stopLocating();
  $('q').blur(); setStatus('מחפש יישוב…', {busy: true}); $('choices').innerHTML = '';
  const res = await geocode(q).catch(() => null);
  if (mine !== searches) return;
  if (!res){ setStatus('שירות החיפוש לא זמין. בדקו את החיבור לאינטרנט ונסו שוב.'); return; }
  if (!res.length){ setStatus('לא מצאתי יישוב בשם הזה. נסה כתיב אחר.'); return; }
  if (res.length === 1 || res[0].name === q){ run(res[0]); return; }
  setStatus('איזה מהם?');
  $('choices').innerHTML = res.map((r, i) => `<button type="button" data-i="${i}">${esc(r.name)}${r.extra ? ' · ' + esc(r.extra) : ''}</button>`).join('');
  $('choices').onclick = ev => { const b = ev.target.closest('button'); if (b) run(res[+b.dataset.i]); };
}

// quiet: רענון ברקע – בכישלון נשארים עם המיקום הקודם בלי הודעת שגיאה
function useLocation({quiet = false, fresh = false} = {}){
  if (!quiet) searches++;   // מבטל חיפוש שעוד לא נענה
  if (!quiet && canLocate()) setStatus('מאתר מיקום…', {busy: true});
  locate({
    fresh,
    onPlace({known, ...place}){ $('q').value = known ? place.name : ''; run(place); },
    onError(text){ quiet && current && canLocate() ? run(current) : setStatus(text); }
  });
}

// רענון: כשעובדים לפי מיקום, מאתרים מחדש (אולי זזתם). אחרת אותו יישוב
const refresh = (fresh = false) => current?.gps ? useLocation({quiet: true, fresh}) : current && run(current);

// ---- התחלה ----
renderLegend();
initScene();
$('f').addEventListener('submit', onSearch);
$('gps').addEventListener('click', () => useLocation({fresh: true}));
checkUpdate();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  checkUpdate();
  if (!shown || Date.now() - shown.at > RETURN_MS) refresh();
});

const first = linkedPlace() ?? lastPlace();
if (first?.gps){ current = first; useLocation({quiet: true}); }   // לפי מיקום: לאתר מחדש, לא להשתמש בקואורדינטות הישנות
else if (first){ $('q').value = first.name; run(first); }

// נקודת הכניסה: מחברת בין בחירת המקום, משיכת הנתונים והציור
import {REFRESH_MS} from './config.js?v=202612162032';
import {$, esc, clockNow} from './dom.js?v=202612162032';
import {geocode, fetchWeather} from './api.js?v=202612162032';
import {radarForecast} from './radar-source.js?v=202612162032';
import {renderLegend, renderNow, renderRain, renderHours, renderDays} from './render.js?v=202612162032';
import {skyNow} from './sky.js?v=202612162032';
import {initScene, scene} from './scene.js?v=202612162032';
import {buddy} from './buddy.js?v=202612162032';
import {locate, canLocate} from './locate.js?v=202612162032';
import {lastPlace, savePlace, linkedPlace} from './place.js?v=202612162032';
import {checkUpdate} from './update.js?v=202612162032';

const WEATHER_PARTS = ['nowCard', 'hTitle', 'hours', 'dTitle', 'days'];   // מוצגים רק כשיש תחזית מודל
let current = null, timer = null;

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
  current = place; clearTimeout(timer);
  $('choices').innerHTML = '';
  setStatus(`בודק את ${place.name}…`, {busy: true});

  const [R, W] = (await Promise.allSettled([radarForecast(place.lat, place.lon), fetchWeather(place.lat, place.lon)])).map(value);
  if (!R && !W){ setStatus('לא הצלחתי למשוך נתונים. בדוק חיבור לאינטרנט ונסה שוב.', {showRefresh: true}); return; }

  show(place, R, W);
  setStatus(statusOf(place), {showRefresh: true, link: mapLink(place)});
  savePlace(place);
  timer = setTimeout(() => refresh(), REFRESH_MS);
}

// R: מכ"ם, W: תחזית מודל. אחד מהם יכול להיות null
function show(place, R, W){
  const rs = renderRain(R, W ? W.leads : [null, null, null]);
  const sky = W ? skyNow(W.current.weather_code, rs) : null;
  if (W){
    renderNow(place, W, sky); renderHours(W, sky); renderDays(W);
    scene(sky.kind, W.current.is_day);
  }
  for (const id of WEATHER_PARTS) $(id).classList.toggle('hide', !W);
  buddy(W, rs, sky);
  $('hint').classList.toggle('hide', !!W);
  $('out').classList.remove('hide');
}

// ---- בחירת מקום ----
async function onSearch(e){
  e.preventDefault();
  const q = $('q').value.trim();
  if (!q) return;
  $('q').blur(); setStatus('מחפש יישוב…', {busy: true}); $('choices').innerHTML = '';
  const res = await geocode(q);
  if (!res.length){ setStatus('לא מצאתי יישוב בשם הזה. נסה כתיב אחר.'); return; }
  if (res.length === 1 || res[0].name === q){ run(res[0]); return; }
  setStatus('איזה מהם?');
  $('choices').innerHTML = res.map((r, i) => `<button type="button" data-i="${i}">${esc(r.name)}${r.extra ? ' · ' + esc(r.extra) : ''}</button>`).join('');
  $('choices').onclick = ev => { const b = ev.target.closest('button'); if (b) run(res[+b.dataset.i]); };
}

// quiet: רענון ברקע – בכישלון נשארים עם המיקום הקודם בלי הודעת שגיאה
function useLocation({quiet = false, fresh = false} = {}){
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
  refresh();
});

const first = linkedPlace() ?? lastPlace();
if (first?.gps){ current = first; useLocation({quiet: true}); }   // לפי מיקום: לאתר מחדש, לא להשתמש בקואורדינטות הישנות
else if (first){ $('q').value = first.name; run(first); }

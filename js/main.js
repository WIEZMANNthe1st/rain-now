// נקודת הכניסה: מחברת בין בחירת המקום, משיכת הנתונים והציור
import {REFRESH_MS} from './config.js?v=202612162252';
import {$, esc, clockNow} from './dom.js?v=202612162252';
import {geocode} from './api.js?v=202612162252';
import {loadSources} from './sources.js?v=202612162252';
import {readTile} from './tile-image.js?v=202612162252';
import {project} from './radar.js?v=202612162252';
import {leadsAt} from './model.js?v=202612162252';
import {renderLegend, renderNow, renderRain, renderHours, renderDays} from './render.js?v=202612162252';
import {skyNow, withoutModel} from './sky.js?v=202612162252';
import {initScene, scene} from './scene.js?v=202612162252';
import {buddy} from './buddy.js?v=202612162252';
import {setStatus, setUpdated} from './status.js?v=202612162252';
import {locate, stopLocating, canLocate} from './locate.js?v=202612162252';
import {lastPlace, savePlace, linkedPlace, leaveLink, samePlace} from './place.js?v=202612162252';
import {checkUpdate} from './update.js?v=202612162252';

const WEATHER_PARTS = ['nowCard', 'hTitle', 'hours', 'dTitle', 'days'];   // מוצגים רק כשיש תחזית מודל
const RETURN_MS = 60_000;     // חזרה ללשונית: מרעננים רק אם עברה דקה
let current = null, timer = null;
let shown = null;             // מה שעל המסך: {place, at, clock}
let runs = 0, searches = 0;   // מונים: תשובה שהגיעה אחרי בקשה חדשה יותר נזרקת

// ---- משיכה וציור ----
async function run(place){
  const mine = ++runs;
  current = place; clearTimeout(timer);
  leaveLink(place);
  $('choices').innerHTML = '';
  setStatus(`בודק את ${place.name}…`, {busy: true});

  const {radar, W} = await loadSources(place, readTile, {cache: 'no-store'});
  if (mine !== runs) return;
  timer = setTimeout(() => refresh(), REFRESH_MS);
  if (!radar && !W) return showFailure(place);

  show(place, radar, W, Date.now());
  shown = {place, at: Date.now(), clock: clockNow()};
  setUpdated(place, refreshNow);
  savePlace(place);
}

// radar, W: תוצאת loadSources. אחד מהם יכול להיות null
function show(place, radar, W, now){
  const R = radar?.covered ? {...project({...radar, lat: place.lat, now}), img: radar.tile.img} : radar;
  const rs = renderRain(R, leadsAt(W?.quarter, now));
  const {code, day} = W ? {code: W.current.weather_code, day: W.current.is_day} : withoutModel(place.lat, place.lon, now);
  const sky = skyNow(code, rs);
  scene(sky.kind, day);
  buddy(W, rs, sky, day);
  if (W){ renderNow(place, W, sky); renderHours(W, sky); renderDays(W); }
  setHint(W ? null : `${place.name}: אין כרגע טמפרטורה ותחזית לשעות הבאות. הגשם בחצי השעה הקרובה הוא לפי המכ"ם.`);
  toggle(WEATHER_PARTS, W);
  toggle(['out'], true);
}

// אין נתונים בכלל: אותו מקום – הנתונים הקודמים נשארים, עם השעה שלהם. מקום אחר – לא משאירים נתונים של מישהו אחר
function showFailure(place){
  const keep = shown && samePlace(shown.place, place);
  if (!keep){
    shown = null;
    toggle([...WEATHER_PARTS, 'out'], false);
    setHint(`אין כרגע נתונים ל${place.name}.`);
  }
  setStatus(`לא הצלחתי למשוך נתונים. ${keep ? `מוצגים הנתונים מ־${shown.clock}. ` : ''}בדקו את החיבור לאינטרנט, אנסה שוב בעוד 5 דקות.`, {onRefresh: refreshNow});
}

function toggle(ids, visible){ for (const id of ids) $(id).classList.toggle('hide', !visible); }
function setHint(text){ if (text) $('hint').textContent = text; toggle(['hint'], text); }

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
  if (!res) return setStatus('שירות החיפוש לא זמין. בדקו את החיבור לאינטרנט ונסו שוב.');
  if (!res.length) return setStatus('לא מצאתי יישוב בשם הזה. נסה כתיב אחר.');
  if (res.length === 1 || res[0].name === q) return run(res[0]);
  showChoices(res);
}

function showChoices(res){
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
const refreshNow = () => refresh(true);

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

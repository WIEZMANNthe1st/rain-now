// נקודת הכניסה: חיפוש, מיקום, רענון, וחיבור כל החלקים
import {REFRESH_MS, STORAGE_KEY} from './config.js?v=202612070746';
import {$, esc, clockNow} from './dom.js?v=202612070746';
import {geocode, placeName, fetchWeather, HERE} from './api.js?v=202612070746';
import {radarForecast} from './radar.js?v=202612070746';
import {renderLegend, renderNow, renderRain, renderHours, renderDays} from './render.js?v=202612070746';
import {initScene, scene} from './scene.js?v=202612070746';
import {buddy} from './buddy.js?v=202612070746';

let current = null, timer = null;

function setStatus(text, {busy = false, refresh = false} = {}){
  $('status').innerHTML = (busy ? '<span class="spin"></span>' : '') + `<span>${esc(text)}</span>`
    + (refresh ? '<button type="button" class="ghost" id="rf">רענון</button>' : '');
  if (refresh) $('rf').onclick = () => current && run(current);
}

const value = r => r.status === 'fulfilled' ? r.value : null;

async function run(place){
  current = place; clearTimeout(timer);
  $('choices').innerHTML = '';
  setStatus(`בודק את ${place.name}…`, {busy: true});

  const [R, W] = (await Promise.allSettled([radarForecast(place.lat, place.lon), fetchWeather(place.lat, place.lon)])).map(value);
  if (!R && !W){ setStatus('לא הצלחתי למשוך נתונים. בדוק חיבור לאינטרנט ונסה שוב.', {refresh: true}); return; }

  const rs = renderRain(R, W ? W.leads : [null, null, null]);
  if (W){ renderNow(place, W); renderHours(W, rs.nowRate); renderDays(W); }
  for (const id of ['nowCard', 'hTitle', 'hours', 'dTitle', 'days']) $(id).classList.toggle('hide', !W);
  if (W) scene(W.current.weather_code, W.current.is_day, rs.nowRate);
  buddy(W, rs);
  $('hint').classList.toggle('hide', !!W);
  $('out').classList.remove('hide');

  setStatus(`עודכן ב־${clockNow()} · מתרענן כל 5 דקות`, {refresh: true});
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(place)); } catch(e){}
  timer = setTimeout(() => run(place), REFRESH_MS);
}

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

const GEO_ERRORS = {
  1: 'הגישה למיקום חסומה. אפשר לאשר אותה בהגדרות הדפדפן (או בהגדרות הטלפון ← פרטיות ← שירותי מיקום), או להקליד שם יישוב.',
  3: 'איתור המיקום לקח יותר מדי זמן. נסו שוב או הקלידו שם יישוב.'
};

function onLocate(){
  if (!window.isSecureContext || !navigator.geolocation){
    setStatus('איתור מיקום עובד רק כשהאפליקציה פתוחה מכתובת אינטרנט מאובטחת (https). אפשר להקליד שם יישוב.'); return;
  }
  setStatus('מאתר מיקום…', {busy: true});
  navigator.geolocation.getCurrentPosition(async p => {
      const lat = +p.coords.latitude.toFixed(4), lon = +p.coords.longitude.toFixed(4);
      const n = await placeName(lat, lon);
      $('q').value = n.name === HERE ? '' : n.name;
      run({...n, lat, lon, gps: true});
    },
    err => setStatus(GEO_ERRORS[err.code] || 'לא הצלחתי לאתר מיקום. נסו שוב או הקלידו שם יישוב.'),
    {timeout: 15000, maximumAge: 600000, enableHighAccuracy: false});
}

renderLegend();
initScene();
$('f').addEventListener('submit', onSearch);
$('gps').addEventListener('click', onLocate);
// עדכון גרסה: GitHub Pages מאפשר לדפדפן לשמור את העמוד עד 10 דקות.
// בודקים אם באתר יש גרסה חדשה יותר מזו שרצה עכשיו, ואם כן טוענים מחדש
const VERSION = new URL(import.meta.url).searchParams.get('v');
async function checkUpdate(){
  try {
    const html = await (await fetch('index.html', {cache: 'no-store'})).text();
    const live = html.match(/js\/main\.js\?v=(\d+)/)?.[1];
    if (live && VERSION && live !== VERSION && sessionStorage.getItem('reloadedFor') !== live){
      sessionStorage.setItem('reloadedFor', live);   // פעם אחת לכל גרסה, כדי לא להיתקע בלולאה
      location.reload();
    }
  } catch(e){}
}
checkUpdate();

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  checkUpdate();
  if (current) run(current);
});

try {
  const last = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (last){ $('q').value = last.gps ? '' : last.name; run(last); }
} catch(e){}

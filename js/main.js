// נקודת הכניסה: חיפוש, מיקום, רענון, וחיבור כל החלקים
import {REFRESH_MS, STORAGE_KEY} from './config.js?v=202612162020';
import {$, esc, clockNow} from './dom.js?v=202612162020';
import {geocode, placeName, fetchWeather, HERE} from './api.js?v=202612162020';
import {radarForecast} from './radar.js?v=202612162020';
import {renderLegend, renderNow, renderRain, renderHours, renderDays} from './render.js?v=202612162020';
import {skyNow} from './sky.js?v=202612162020';
import {initScene, scene} from './scene.js?v=202612162020';
import {buddy} from './buddy.js?v=202612162020';

let current = null, timer = null;

function setStatus(text, {busy = false, showRefresh = false, link = null} = {}){
  $('status').innerHTML = (busy ? '<span class="spin"></span>' : '') + `<span>${esc(text)}`
    + (link ? ` · <a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.text)}</a>` : '') + '</span>'
    + (showRefresh ? '<button type="button" class="ghost" id="rf">רענון</button>' : '');
  if (showRefresh) $('rf').onclick = () => refresh(true);
}

const value = r => r.status === 'fulfilled' ? r.value : null;

async function run(place){
  current = place; clearTimeout(timer);
  $('choices').innerHTML = '';
  setStatus(`בודק את ${place.name}…`, {busy: true});

  const [R, W] = (await Promise.allSettled([radarForecast(place.lat, place.lon), fetchWeather(place.lat, place.lon)])).map(value);
  if (!R && !W){ setStatus('לא הצלחתי למשוך נתונים. בדוק חיבור לאינטרנט ונסה שוב.', {showRefresh: true}); return; }

  const rs = renderRain(R, W ? W.leads : [null, null, null]);
  const sky = W ? skyNow(W.current.weather_code, rs) : null;
  if (W){ renderNow(place, W, sky); renderHours(W, sky); renderDays(W); }
  for (const id of ['nowCard', 'hTitle', 'hours', 'dTitle', 'days']) $(id).classList.toggle('hide', !W);
  if (W) scene(sky.kind, W.current.is_day);
  buddy(W, rs, sky);
  $('hint').classList.toggle('hide', !!W);
  $('out').classList.remove('hide');

  const acc = place.gps && place.acc ? ` · דיוק המיקום כ־${place.acc >= 1000 ? (place.acc / 1000).toFixed(1) + ' ק"מ' : place.acc + ' מ\''}` : '';
  setStatus(`עודכן ב־${clockNow()} · מתרענן כל 5 דקות${acc}`, {showRefresh: true,
    link: place.gps ? {href: `https://www.google.com/maps?q=${place.lat},${place.lon}`, text: 'איפה זה במפה?'} : null});
  if (!place.link) try { localStorage.setItem(STORAGE_KEY, JSON.stringify(place)); } catch(e){}
  timer = setTimeout(() => refresh(), REFRESH_MS);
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

// איתור מיקום. הטלפון מחזיר לפעמים קודם מיקום ישן או גס, ורק אחר כך מיקום מדויק,
// לכן ממשיכים להאזין עד 20 שניות ומעדכנים כשמגיע מיקום טוב יותר
const WATCH_MS = 20_000, GOOD_ENOUGH_M = 100;
let watchId = null;

function stopWatch(){ if (watchId != null){ navigator.geolocation.clearWatch(watchId); watchId = null; } }

const distKm = (a, b) => 111 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));

async function useFix(coords){
  const lat = +coords.latitude.toFixed(4), lon = +coords.longitude.toFixed(4), acc = Math.round(coords.accuracy);
  const n = await placeName(lat, lon);
  $('q').value = n.name === HERE ? '' : n.name;
  run({name: n.name, extra: [n.extra, 'לפי המיקום שלך'].filter(Boolean).join(' · '), lat, lon, gps: true, acc});
  return {lat, lon, acc};
}

// quiet: רענון ברקע – בכישלון נשארים עם המיקום הקודם בלי הודעת שגיאה.
// fresh: לחיצה של המשתמש – בלי מיקום שמור מהדקה האחרונה
function locate({quiet = false, fresh = false} = {}){
  if (!window.isSecureContext || !navigator.geolocation){
    setStatus('איתור מיקום עובד רק כשהאפליקציה פתוחה מכתובת אינטרנט מאובטחת (https). אפשר להקליד שם יישוב.'); return;
  }
  if (!quiet) setStatus('מאתר מיקום…', {busy: true});
  stopWatch();
  let best = null;
  watchId = navigator.geolocation.watchPosition(async ({coords}) => {
      const fix = {lat: coords.latitude, lon: coords.longitude, acc: coords.accuracy};
      // מעדכנים בפעם הראשונה, כשהדיוק השתפר משמעותית, או כשהמיקום זז יותר מהדיוק שהיה
      const better = !best || (fix.acc < best.acc / 2 && best.acc > 200) || distKm(fix, best) > Math.max(1, best.acc / 1000);
      if (better){ best = fix; await useFix(coords); }
      if (fix.acc <= GOOD_ENOUGH_M) stopWatch();
    },
    err => {
      if (best) return;   // כבר יש מיקום, מתעלמים
      stopWatch();
      if (quiet && current) run(current);
      else setStatus(GEO_ERRORS[err.code] || 'לא הצלחתי לאתר מיקום. נסו שוב או הקלידו שם יישוב.');
    },
    {enableHighAccuracy: true, timeout: 15000, maximumAge: fresh ? 0 : 60_000});
  setTimeout(stopWatch, WATCH_MS);
}

// רענון: כשעובדים לפי מיקום, מאתרים מחדש (אולי זזתם). אחרת אותו יישוב
const refresh = (fresh = false) => current?.gps ? locate({quiet: true, fresh}) : current && run(current);

renderLegend();
initScene();
$('f').addEventListener('submit', onSearch);
$('gps').addEventListener('click', () => locate({fresh: true}));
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
  refresh();
});

// קישור ליישוב מסוים (?name=רחובות&lat=…&lon=…): כך הווידג'ט פותח את האתר על אותה נקודה שהוא מציג.
// לא נשמר כמקום האחרון, כדי לא לדרוס את הבחירה הרגילה
function linked(){
  const q = new URLSearchParams(location.search), lat = parseFloat(q.get('lat')), lon = parseFloat(q.get('lon')), name = q.get('name');
  return name && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? {name: name.slice(0, 60), extra: '', lat, lon, link: true} : null;
}

try {
  const link = linked(), last = link ?? JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (last?.gps){ current = last; locate({quiet: true}); }   // לפי מיקום: לאתר מחדש, לא להשתמש בקואורדינטות הישנות
  else if (last){ $('q').value = last.name; run(last); }
} catch(e){}

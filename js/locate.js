// איתור המיקום של המכשיר
import {placeName, HERE} from './api.js?v=202612162252';

const ERRORS = {
  1: 'הגישה למיקום חסומה. אפשר לאשר אותה בהגדרות הדפדפן (או בהגדרות הטלפון ← פרטיות ← שירותי מיקום), או להקליד שם יישוב.',
  3: 'איתור המיקום לקח יותר מדי זמן. נסו שוב או הקלידו שם יישוב.'
};
const INSECURE = 'איתור מיקום עובד רק כשהאפליקציה פתוחה מכתובת אינטרנט מאובטחת (https). אפשר להקליד שם יישוב.';

// הטלפון מחזיר לפעמים קודם מיקום ישן או גס, ורק אחר כך מיקום מדויק,
// לכן ממשיכים להאזין עד 20 שניות ומעדכנים כשמגיע מיקום טוב יותר
const WATCH_MS = 20_000, GOOD_ENOUGH_M = 100;
let watchId = null, session = 0;

function stopWatch(){ if (watchId != null){ navigator.geolocation.clearWatch(watchId); watchId = null; } }

const distKm = (a, b) => 111 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));

// מעדכנים בפעם הראשונה, כשהדיוק השתפר משמעותית, או כשהמיקום זז יותר מהדיוק שהיה
const isBetter = (fix, best) => !best || (fix.acc < best.acc / 2 && best.acc > 200) || distKm(fix, best) > Math.max(1, best.acc / 1000);

async function toPlace(coords){
  const lat = +coords.latitude.toFixed(4), lon = +coords.longitude.toFixed(4), n = await placeName(lat, lon);
  return {name: n.name, extra: [n.extra, 'לפי המיקום שלך'].filter(Boolean).join(' · '), lat, lon, gps: true, acc: Math.round(coords.accuracy), known: n.name !== HERE};
}

// מפסיק לגמרי: גם תשובה שכבר בדרך לא תחליף את מה שנבחר אחר כך
export function stopLocating(){ session++; stopWatch(); }

export const canLocate = () => window.isSecureContext && !!navigator.geolocation;

// fresh: בלי מיקום שמור מהדקה האחרונה. onPlace נקראת לכל מיקום טוב יותר, onError רק אם לא נמצא אף אחד
export function locate({fresh = false, onPlace, onError}){
  if (!canLocate()) return onError(INSECURE);
  stopLocating();
  const mine = session;
  let best = null;
  watchId = navigator.geolocation.watchPosition(
    async ({coords}) => {
      const fix = {lat: coords.latitude, lon: coords.longitude, acc: coords.accuracy};
      if (isBetter(fix, best)){
        best = fix;
        const place = await toPlace(coords);
        if (mine !== session) return;
        if (best === fix) onPlace(place);
      }
      if (fix.acc <= GOOD_ENOUGH_M) stopWatch();
    },
    err => {
      if (best) return;   // כבר יש מיקום, מתעלמים
      stopWatch();
      onError(ERRORS[err.code] || 'לא הצלחתי לאתר מיקום. נסו שוב או הקלידו שם יישוב.');
    },
    {enableHighAccuracy: true, timeout: 15000, maximumAge: fresh ? 0 : 60_000});
  setTimeout(() => { if (mine === session) stopWatch(); }, WATCH_MS);
}

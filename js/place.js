// המקום שמוצג: זכירת המקום האחרון בדפדפן, וקישור ליישוב מסוים
import {STORAGE_KEY} from './config.js?v=202612162328';

const inRange = (v, max) => Number.isFinite(v) && Math.abs(v) <= max;
const isPlace = p => !!p?.name && inRange(p.lat, 90) && inRange(p.lon, 180);

export const samePlace = (a, b) => a.name === b.name && Math.hypot(a.lat - b.lat, a.lon - b.lon) < .02;

export function lastPlace(){
  try {
    const p = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return isPlace(p) ? p : null;
  } catch(e){ return null; }
}

export function savePlace(place){
  if (place.link) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(place)); } catch(e){}
}

// אחרי שבוחרים מקום אחר, הקישור יורד מהכתובת: רענון הדף לא יחזיר ליישוב הקודם
export function leaveLink(place){
  if (!place.link && location.search) history.replaceState(null, '', location.pathname);
}

// קישור ליישוב מסוים (?name=רחובות&lat=…&lon=…): כך הווידג'ט פותח את האתר על אותה נקודה שהוא מציג.
// לא נשמר כמקום האחרון, כדי לא לדרוס את הבחירה הרגילה
export function linkedPlace(){
  const q = new URLSearchParams(location.search);
  const p = {name: q.get('name')?.slice(0, 60), extra: '', lat: parseFloat(q.get('lat')), lon: parseFloat(q.get('lon')), link: true};
  return isPlace(p) ? p : null;
}

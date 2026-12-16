// המקום שמוצג: זכירת המקום האחרון בדפדפן, וקישור ליישוב מסוים
import {STORAGE_KEY} from './config.js?v=202612162050';

export function lastPlace(){
  try {
    const p = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return p && p.name && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? p : null;
  } catch(e){ return null; }
}

export function savePlace(place){
  if (place.link) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(place)); } catch(e){}
}

// קישור ליישוב מסוים (?name=רחובות&lat=…&lon=…): כך הווידג'ט פותח את האתר על אותה נקודה שהוא מציג.
// לא נשמר כמקום האחרון, כדי לא לדרוס את הבחירה הרגילה
export function linkedPlace(){
  const q = new URLSearchParams(location.search), lat = parseFloat(q.get('lat')), lon = parseFloat(q.get('lon')), name = q.get('name');
  return name && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? {name: name.slice(0, 60), extra: '', lat, lon, link: true} : null;
}

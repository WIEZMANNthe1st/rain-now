// קריאות לשירותים חיצוניים: חיפוש יישוב, שם מקום לפי מיקום, ותחזית Open-Meteo
import {fromHourStart} from './model.js?v=202612162252';

// שירות שלא עונה ולא מחזיר שגיאה נחשב לתקלה אחרי ms, כדי שלא נחכה לו בלי סוף.
// במארח של הווידג'ט אין clearTimeout, ושם יש ממילא הגבלה של 15 שניות לכל בקשה
export function within(ms, promise){
  if (typeof clearTimeout === 'undefined') return promise;
  let timer;
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('timeout')), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}
const LOOKUP_MS = 8000;   // חיפוש יישוב ושם מקום

export async function getJSON(url, opts){
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function searchOpenMeteo(q){
  const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${q}&count=6&language=he&countryCode=IL`);
  return (j.results || []).map(r => ({name: r.name, extra: r.admin1 || '', lat: r.latitude, lon: r.longitude}));
}

async function searchOpenStreetMap(q){
  const j = await getJSON(`https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=il,ps&accept-language=he&q=${q}`);
  return j.map(r => {
    const parts = r.display_name.split(',');
    return {name: parts[0], extra: parts.slice(1, 3).join(','), lat: +r.lat, lon: +r.lon};
  });
}

// רשימת יישובים, ריקה כשאין כזה. השירות השני הוא גיבוי. זורק שגיאה רק כששניהם לא ענו
export async function geocode(name){
  const q = encodeURIComponent(name);
  const found = await within(LOOKUP_MS, searchOpenMeteo(q)).catch(() => null);
  if (found?.length) return found;
  return within(LOOKUP_MS, searchOpenStreetMap(q)).catch(e => { if (found) return found; throw e; });
}

export const HERE = 'המיקום שלך';

export async function placeName(lat, lon){
  try {
    const j = await within(LOOKUP_MS, getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=he`));
    return {name: j.locality || j.city || HERE, extra: j.principalSubdivision || ''};
  } catch(e){ return {name: HERE, extra: ''}; }
}

const FIELDS = {
  current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
  hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code,is_day',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max'
};

// מחזיר את תשובת Open-Meteo, ובנוסף:
// hourly.precipitation ו־precipitation_probability – לשעה שמתחילה ב־time[i] (ראו fromHourStart),
// quarter – הגשם ברבעי שעה {t: זמנים, mm}, לשימוש leadsAt. hourly.t – זמני השעות. כל הזמנים במילישניות
export async function fetchWeather(lat, lon){
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=Asia%2FJerusalem&forecast_days=7`
    + `&current=${FIELDS.current}&hourly=${FIELDS.hourly}&daily=${FIELDS.daily}`
    + '&minutely_15=precipitation&forecast_minutely_15=12&past_minutely_15=1';
  const j = await getJSON(url);
  if (!j.hourly) throw new Error('no data');
  const off = j.utc_offset_seconds * 1000, toMs = s => Date.parse(s + 'Z') - off;
  j.quarter = {t: j.minutely_15.time.map(toMs), mm: j.minutely_15.precipitation};
  j.hourly.t = j.hourly.time.map(toMs);
  for (const k of ['precipitation', 'precipitation_probability']) j.hourly[k] = fromHourStart(j.hourly[k]);
  return j;
}

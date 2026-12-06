// קריאות לשירותים חיצוניים: חיפוש יישוב, שם מקום לפי מיקום, ותחזית Open-Meteo
import {LEADS} from './config.js?v=202612061644';

const getJSON = async (url, opts) => (await fetch(url, opts)).json();

export async function geocode(name){
  const q = encodeURIComponent(name);
  try {
    const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${q}&count=6&language=he&countryCode=IL`);
    const res = (j.results || []).map(r => ({name: r.name, extra: r.admin1 || '', lat: r.latitude, lon: r.longitude}));
    if (res.length) return res;
  } catch(e){}
  // גיבוי: OpenStreetMap
  try {
    const j = await getJSON(`https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=il,ps&accept-language=he&q=${q}`);
    return j.map(r => {
      const parts = r.display_name.split(',');
      return {name: parts[0], extra: parts.slice(1, 3).join(','), lat: +r.lat, lon: +r.lon};
    });
  } catch(e){ return []; }
}

export const HERE = 'המיקום שלך';

export async function placeName(lat, lon){
  try {
    const j = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=he`);
    return {name: j.locality || j.city || HERE, extra: j.principalSubdivision || ''};
  } catch(e){ return {name: HERE, extra: ''}; }
}

const FIELDS = {
  current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day',
  hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code,is_day',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max'
};

// מחזיר את תשובת Open-Meteo, ובנוסף:
// leads – עוצמת גשם לפי המודל (מ"מ/שעה) לכל אחד מ־LEADS, hourly.t – זמני השעות במילישניות
export async function fetchWeather(lat, lon){
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=Asia%2FJerusalem&forecast_days=7`
    + `&current=${FIELDS.current}&hourly=${FIELDS.hourly}&daily=${FIELDS.daily}`
    + '&minutely_15=precipitation&forecast_minutely_15=6&past_minutely_15=1';
  const j = await getJSON(url);
  if (!j.hourly) throw new Error('no data');
  const off = j.utc_offset_seconds * 1000, toMs = s => Date.parse(s + 'Z') - off;
  const mt = j.minutely_15.time.map(toMs), mp = j.minutely_15.precipitation;
  j.leads = LEADS.map(L => {
    const t = Date.now() + L * 60_000;
    const i = mt.findIndex((x, k) => x <= t && (mt[k + 1] ?? Infinity) > t);
    return i < 0 ? null : (mp[i] || 0) * 4;  // מ"מ ל־15 דק' ← מ"מ לשעה
  });
  j.hourly.t = j.hourly.time.map(toMs);
  return j;
}

// אינדקס השעה הנוכחית בתחזית השעתית
export function currentHourIndex(hourly){
  const now = Date.now();
  const i = hourly.t.findIndex((t, k) => t <= now && (hourly.t[k + 1] ?? Infinity) > now);
  return i < 0 ? 0 : i;
}

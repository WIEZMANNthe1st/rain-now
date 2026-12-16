// הליבה של הווידג'ט: אותם מודולים של האתר (מכ"ם, החלטה, ויצמן), כדי ששניהם יציגו אותה תחזית.
// לבנייה: npm run widget
import {tiles, toGrid, motion, average, projectWith} from '../js/radar.js';
import {fetchWeather, leadsAt, currentHourIndex} from '../js/api.js';
import {decide} from '../js/nowcast.js';
import {skyNow} from '../js/sky.js';
import {message, rainLater} from '../js/buddy.js';
import {kindWithRain} from '../js/config.js';
import {bytes, decode} from './png.js';

const STEP = 10 * 60_000, AHEAD = 7;   // התחזית מחושבת מראש ל־60 הדקות הבאות, בצעדים של 10
const round = v => Math.round(v * 1e4) / 1e4;
const value = r => r.status === 'fulfilled' ? r.value : null;

// לווידג'ט אין גישה לפיקסלים של תמונה. wsrv.nl מחזיר את אותו אריח כטקסט base64
async function tile(url){
  const r = await fetch('https://wsrv.nl/?url=' + url.replace('https://', '') + '&encoding=base64&output=png');
  if (!r.ok) throw new Error('tile ' + r.status);
  return decode(bytes(await r.text())).data;
}

async function radar(lat, lon, now){
  const t = tiles(await (await fetch('https://api.rainviewer.com/public/weather-maps.json')).json(), lat, lon);
  const [cov, ...frames] = await Promise.all([tile(t.coverage).catch(() => null), ...t.frames.map(tile)]);
  if (cov && cov[(128 * 256 + 128) * 4 + 3] > 0) return [{covered: false}];
  const g = frames.map(toGrid), mv = average(motion(g[1], g[2]), motion(g[0], g[1]));
  return Array.from({length: AHEAD}, (_, i) => {
    const p = projectWith({last: g[2], mv, time: t.time, lat, now: now + i * STEP});
    return {covered: true, now: round(p.now), nowFrac: round(p.nowFrac), speed: round(p.speed), mv, timeline: p.timeline.map(round), out: p.out.map(o => ({L: o.L, rate: round(o.rate), frac: round(o.frac)}))};
  });
}

export async function load({lat, lon}, now){
  const [R, W] = (await Promise.allSettled([radar(lat, lon, now), fetchWeather(lat, lon)])).map(value);
  if (!R && !W) throw new Error('no data');
  let w = null;
  if (W){
    const h = W.hourly, i = currentHourIndex(h), cut = a => a.slice(i, i + 27);
    w = {zone: W.timezone, code: W.current.weather_code, day: W.current.is_day, temp: W.current.temperature_2m, quarter: W.quarter,
      hourly: {t: cut(h.t), time: cut(h.time), temperature_2m: cut(h.temperature_2m), precipitation_probability: cut(h.precipitation_probability), precipitation: cut(h.precipitation), weather_code: cut(h.weather_code), is_day: cut(h.is_day)}};
  }
  return {at: now, R, w};
}

// מה להציג ברגע now
export function view(d, now){
  const step = Math.max(0, Math.round((now - d.at) / STEP)), w = d.w, h = w?.hourly;
  const R = d.R ? (d.R[0].covered ? d.R[step] ?? null : d.R[0]) : null;
  const rs = decide(R, w ? leadsAt(w.quarter, now) : [null, null, null]);
  const i = h ? Math.max(0, h.t.findLastIndex(t => t <= now)) : 0, old = i > 0;   // עברה שעה: הקוד והטמפרטורה של השעה שהתחילה
  const code = !w ? 3 : old ? h.weather_code[i] : w.code, day = !w ? 1 : old ? h.is_day[i] : w.day, temp = !w ? null : old ? h.temperature_2m[i] : w.temp;
  const sky = skyNow(code, rs);
  return {rs, sky, day: !!day, temp, says: message({rs, kind: sky.kind, isDay: day, temp: temp ?? 20, later: rainLater(w, now)}),
    hours: !h ? [] : h.t.map((t, k) => ({at: t, temp: h.temperature_2m[k], p: h.precipitation_probability[k] ?? 0, day: !!h.is_day[k], kind: kindWithRain(h.weather_code[k], h.precipitation[k] || 0)})).filter(x => x.at > now).slice(0, 14)};
}

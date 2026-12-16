// הליבה של הווידג'ט: אותם מודולים של האתר (מכ"ם, החלטה, ויצמן), כדי ששניהם יציגו אותה תחזית.
// לבנייה: npm run widget
import {tiles, toGrid, movement, project} from '../js/radar.js';
import {fetchWeather, leadsAt, currentHourIndex} from '../js/api.js';
import {decide} from '../js/nowcast.js';
import {skyNow, isDaylight} from '../js/sky.js';
import {message, rainLater} from '../js/buddy.js';
import {kindWithRain, rank} from '../js/config.js';
import {headline, outdatedHeadline} from './headline.js';
import {bytes, decode} from './png.js';

const STEP = 10 * 60_000, AHEAD = 7, HOURS_SHOWN = 14;   // התחזית מחושבת מראש ל־60 הדקות הבאות, בצעדים של 10
const round = v => Math.round(v * 1e4) / 1e4;
const value = r => r.status === 'fulfilled' ? r.value : null;

// לווידג'ט אין גישה לפיקסלים של תמונה. wsrv.nl מחזיר את אותו אריח כטקסט base64
async function tile(url){
  const r = await fetch('https://wsrv.nl/?url=' + url.replace('https://', '') + '&encoding=base64&output=png');
  if (!r.ok) throw new Error('tile ' + r.status);
  return decode(bytes(await r.text())).data;
}

async function radar(lat, lon, now){
  const t = tiles(await (await fetch('https://api.rainviewer.com/public/weather-maps.json')).json(), lat, lon, now);
  const [cov, ...frames] = await Promise.all([tile(t.coverage).catch(() => null), ...t.frames.map(tile)]);
  if (cov && cov[(128 * 256 + 128) * 4 + 3] > 0) return [{covered: false}];
  const grids = frames.map(toGrid), last = grids.at(-1), mv = movement(grids);
  return Array.from({length: AHEAD}, (_, i) => {
    const p = project({last, mv, time: t.time, lat, now: now + i * STEP});
    return {covered: true, now: round(p.now), nowFrac: round(p.nowFrac), speed: round(p.speed), mv, timeline: p.timeline.map(round), out: p.out.map(o => ({L: o.L, rate: round(o.rate), frac: round(o.frac)}))};
  });
}

const HOURLY = ['t', 'time', 'temperature_2m', 'precipitation_probability', 'precipitation', 'weather_code', 'is_day'], HOURS_KEPT = 27;

// רק מה שהווידג'ט צריך לזכור: המצב שלו מוגבל בגודל
function trim(W){
  const i = currentHourIndex(W.hourly);
  return {
    code: W.current.weather_code, day: W.current.is_day, temp: W.current.temperature_2m, quarter: W.quarter,
    hourly: Object.fromEntries(HOURLY.map(k => [k, W.hourly[k].slice(i, i + HOURS_KEPT)]))
  };
}

export async function load({lat, lon}, now){
  const [R, W] = (await Promise.allSettled([radar(lat, lon, now), fetchWeather(lat, lon)])).map(value);
  if (!R && !W) throw new Error('no data');
  return {at: now, lat, lon, R, w: W && trim(W)};
}

// המכ"ם לרגע now: הצעד הקרוב ביותר. null אם הנתונים ישנים מדי
function radarAt({at, R}, now){
  if (!R || !R[0].covered) return R && R[0];
  return R[Math.max(0, Math.round((now - at) / STEP))] ?? null;
}

// מזג האוויר לרגע now. כשעברה שעה מאז הטעינה: לפי התחזית של השעה שהתחילה
function weatherAt({w, lat, lon}, now){
  if (!w) return {code: 3, day: isDaylight(lat, lon, now), temp: null};
  const h = w.hourly, i = h.t.findLastIndex(t => t <= now);
  return i > 0 ? {code: h.weather_code[i], day: h.is_day[i], temp: h.temperature_2m[i]} : w;
}

function hoursAfter(w, now){
  if (!w) return [];
  const h = w.hourly;
  return h.t.map((t, i) => ({at: t, temp: h.temperature_2m[i], p: h.precipitation_probability[i] ?? 0, day: !!h.is_day[i], kind: kindWithRain(h.weather_code[i], h.precipitation[i] || 0)}))
    .filter(x => x.at > now).slice(0, HOURS_SHOWN);
}

// מה להציג ברגע now
export function view(d, now){
  const {w} = d, R = radarAt(d, now), model = w ? leadsAt(w.quarter, now) : [null, null, null];
  const rs = decide(R, model), {code, day, temp} = weatherAt(d, now), sky = skyNow(code, rs);
  const outdated = !R?.covered && model.includes(null);   // הטלפון לא עדכן שעות, ואין נתונים לחצי השעה: לא אומרים "אין גשם"

  return {
    rs, sky, day: !!day, temp,
    headline: outdated ? outdatedHeadline(now - d.at) : headline(rs, sky),
    dry: outdated || rs.dry,
    steps: rs.rows.map(r => ({L: r.L, name: r.level[1], rank: rank(r.rate)})),
    says: outdated ? 'לא התעדכנתי כבר הרבה זמן. באתר יש תחזית טרייה.' : message({rs, kind: sky.kind, isDay: day, temp, later: rainLater(w, now)}),
    hours: hoursAfter(w, now)
  };
}

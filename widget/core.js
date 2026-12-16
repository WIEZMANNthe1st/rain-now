// הליבה של הווידג'ט: אותם מודולים של האתר (מכ"ם, החלטה, ויצמן), כדי ששניהם יציגו אותה תחזית.
// לבנייה: npm run widget
import {loadSources} from '../js/sources.js';
import {project} from '../js/radar.js';
import {leadsAt, currentHourIndex} from '../js/model.js';
import {decide} from '../js/nowcast.js';
import {skyNow, withoutModel} from '../js/sky.js';
import {message, rainLater} from '../js/says.js';
import {kindWithRain, rank} from '../js/config.js';
import {headline, growth, outdatedHeadline} from './headline.js';
import {bytes, decode} from './png.js';

const STEP = 10 * 60_000, AHEAD = 7, HOURS_SHOWN = 14;   // התחזית מחושבת מראש ל־60 הדקות הבאות, בצעדים של 10
const HOURS_KEPT = 27;
const round = v => Math.round(v * 1e4) / 1e4;

// לווידג'ט אין גישה לפיקסלים של תמונה. wsrv.nl מחזיר את אותו אריח כטקסט base64
async function readTile(url){
  const r = await fetch('https://wsrv.nl/?url=' + url.replace('https://', '') + '&encoding=base64&output=png');
  if (!r.ok) throw new Error('tile ' + r.status);
  return decode(bytes(await r.text()));
}

// ---- מה נשמר: המצב של הווידג'ט מוגבל בגודל, ולכן רק מה שצריך להציג ----
// תחזית המכ"ם לכל אחד מהצעדים הבאים
function radarSteps(radar, lat, now){
  if (!radar?.covered) return radar && [radar];
  return Array.from({length: AHEAD}, (_, i) => {
    const p = project({...radar, lat, now: now + i * STEP});
    return {covered: true, now: round(p.now), nowFrac: round(p.nowFrac), speed: round(p.speed), mv: p.mv, timeline: p.timeline.map(round), out: p.out.map(o => ({L: o.L, rate: round(o.rate), frac: round(o.frac)}))};
  });
}

const HOURLY = ['t', 'time', 'temperature_2m', 'precipitation_probability', 'precipitation', 'weather_code', 'is_day'];
function trim(W){
  const i = currentHourIndex(W.hourly);
  return {
    code: W.current.weather_code, day: W.current.is_day, temp: W.current.temperature_2m, quarter: W.quarter,
    hourly: Object.fromEntries(HOURLY.map(k => [k, W.hourly[k].slice(i, i + HOURS_KEPT)]))
  };
}

export async function load({lat, lon}, now){
  const {radar, W} = await loadSources({lat, lon}, readTile);
  if (!radar && !W) throw new Error('no data');
  return {at: now, lat, lon, R: radarSteps(radar, lat, now), w: W && trim(W)};
}

// ---- מה מוצג ברגע now, לפי מה שנשמר ----
// המכ"ם לרגע now: הצעד הקרוב ביותר. null אם הנתונים ישנים מדי
function radarAt({at, R}, now){
  if (!R || !R[0].covered) return R && R[0];
  return R[Math.max(0, Math.round((now - at) / STEP))] ?? null;
}

// מזג האוויר לרגע now. כשעברה שעה מאז הטעינה: לפי התחזית של השעה שהתחילה
function weatherAt({w, lat, lon}, now){
  if (!w) return withoutModel(lat, lon, now);
  const h = w.hourly, i = h.t.findLastIndex(t => t <= now);
  return i > 0 ? {code: h.weather_code[i], day: h.is_day[i], temp: h.temperature_2m[i]} : w;
}

function hoursAfter(w, now){
  if (!w) return [];
  const h = w.hourly;
  return h.t.map((t, i) => ({at: t, temp: h.temperature_2m[i], p: h.precipitation_probability[i] ?? 0, day: !!h.is_day[i], kind: kindWithRain(h.weather_code[i], h.precipitation[i] || 0)}))
    .filter(x => x.at > now).slice(0, HOURS_SHOWN);
}

export function view(d, now){
  const {w} = d, R = radarAt(d, now), model = leadsAt(w?.quarter, now);
  const rs = decide(R, model), {code, day, temp} = weatherAt(d, now), sky = skyNow(code, rs);
  const outdated = !R?.covered && model.includes(null);   // הטלפון לא עדכן שעות, ואין נתונים לחצי השעה: לא אומרים "אין גשם"
  const words = outdated
    ? {headline: outdatedHeadline(now - d.at), growth: null, dry: true, says: 'לא התעדכנתי כבר הרבה זמן. באתר יש תחזית טרייה.'}
    : {headline: headline(rs, sky), growth: growth(rs), dry: rs.dry, says: message({rs, kind: sky.kind, isDay: day, temp, later: rainLater(w, now)})};
  return {
    rs, sky, day: !!day, temp, ...words,
    steps: rs.rows.map(r => ({L: r.L, name: r.level[1], rank: rank(r.rate)})),
    hours: hoursAfter(w, now)
  };
}

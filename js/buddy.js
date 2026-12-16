// ויצמן: מדבקה ובועת דיבור שמשתנות לפי מזג האוויר
import {WET} from './config.js?v=202612162050';
import {inMinutes} from './nowcast.js?v=202612162050';
import {$, hhmm} from './dom.js?v=202612162050';

const STICKER = {
  rain: 'assets/weitzman-rain.webp',
  sun: 'assets/weitzman-sun.webp',
  night: 'assets/weitzman-night.webp'
};

// השעה הראשונה בטווח 1–6 שעות מעכשיו עם סיכוי גשם של 60% ומעלה
export function rainLater(W, now = Date.now()){
  if (!W) return null;
  const h = W.hourly;
  for (let i = 0; i < h.t.length; i++){
    if (h.t[i] < now + 3600e3) continue;
    if (h.t[i] > now + 6 * 3600e3) break;
    if ((h.precipitation_probability[i] ?? 0) >= 60) return hhmm(h.time[i]);
  }
  return null;
}

export function message({rs, kind, isDay, temp, later}){
  const wetNow = rs.nowRate >= WET && rs.now.likely;
  if (wetNow && rs.nowRate >= 20) return 'בחוץ שוטף. אני נשאר על הספה, ואתם לא יוצאים בלי מטריה.';
  if (wetNow) return 'יורד עכשיו. מטריה, מעיל, ומגבת בשבילי כשחוזרים.';
  // "ייתכן שיורד": אותו זמן כמו בשורת ההסבר של הכרטיס, ולא זמן השורה הרטובה הבאה
  if (rs.nowRate >= WET) return rs.coming ? `הגשם מגיע ${inMinutes(rs.coming.min)}, ואולי כבר מטפטף. קחו מטריה!` : 'אולי כבר מטפטף. קחו מטריה!';
  if (rs.start) return `${rs.start.maybe ? 'ייתכן ' : ''}${rs.start.name} ${inMinutes(rs.start.min)}. אם יוצאים איתי, זה הזמן. סיבוב קצר!`;
  if (kind === 'snow') return 'המודל מדבר על שלג! מעיל לכם, סוודר לי.';
  if (rs.hint === 'rain') return 'המכ"ם רגוע, אבל המודל מדבר על גשם קל. בכל זאת, קחו מטריה.';
  if (rs.hint) return 'אולי כמה טיפות, לא יותר. אפשר לצאת לסיבוב!';
  if (temp == null) return 'לפי המכ"ם יבש בחצי השעה הקרובה. על השאר אין לי נתונים כרגע.';
  if (!isDay) return later ? `לילה יבש, אבל לקראת ${later} צפוי גשם. סיבוב לילה קצר עכשיו?` : 'לילה שקט ויבש. סיבוב אחרון ולישון.';
  if (temp < 10) return 'יבש אבל קר. מעיל לכם, סוודר לי.';
  if (temp >= 28) return 'חם! מים קרים לי, צל לכם, ואת הטיול נעשה לקראת ערב.';
  return later ? `יבש בחצי השעה הקרובה, אבל לקראת ${later} צפוי גשם. רצועה ויוצאים עכשיו!` : 'יבש לגמרי בחצי השעה הקרובה. יום מושלם לטיול איתי!';
}

function sticker({rs, kind, isDay}){
  if (!rs.dry || kind === 'snow' || kind === 'cloudy' || kind === 'fog') return 'rain';
  return isDay ? 'sun' : 'night';
}

// W: תחזית Open-Meteo (או null), rs: תוצאת renderRain, sky: תוצאת skyNow
export function buddy(W, rs, sky, isDay){
  const ctx = {rs, kind: sky.kind, isDay, temp: W ? W.current.temperature_2m : null, later: rainLater(W)};
  const v = sticker(ctx), img = $('buddyImg');
  if (img.dataset.v !== v){
    img.src = STICKER[v];
    img.dataset.v = v;
    img.style.animation = 'none'; img.offsetWidth; img.style.animation = '';   // הפעלת אנימציית הקפיצה מחדש
  }
  $('bText').textContent = message(ctx);
}

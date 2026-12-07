// ויצמן: מדבקה ובועת דיבור שמשתנות לפי מזג האוויר
import {wmo, WET, WET_KINDS} from './config.js?v=202612071747';
import {$, hhmm} from './dom.js?v=202612071747';

const STICKER = {
  rain: 'assets/weitzman-rain.webp',
  sun: 'assets/weitzman-sun.webp',
  night: 'assets/weitzman-night.webp'
};

// השעה הראשונה בטווח 1–6 שעות מעכשיו עם סיכוי גשם של 60% ומעלה
function rainLater(W){
  if (!W) return null;
  const h = W.hourly, now = Date.now();
  for (let i = 0; i < h.t.length; i++){
    if (h.t[i] < now + 3600e3) continue;
    if (h.t[i] > now + 6 * 3600e3) break;
    if ((h.precipitation_probability[i] ?? 0) >= 60) return hhmm(h.time[i]);
  }
  return null;
}

function message({rs, kind, isDay, temp, later}){
  const wetNow = rs.nowRate >= WET;
  if (wetNow && rs.nowRate >= 20) return 'בחוץ שוטף. אני נשאר על הספה, ואתם לא יוצאים בלי מטריה.';
  if (wetNow) return 'יורד עכשיו. מטריה, מעיל, ומגבת בשבילי כשחוזרים.';
  if (rs.first) return `${rs.firstLv} בעוד כ־${rs.first} דקות. אם יוצאים איתי, זה הזמן. סיבוב קצר!`;
  if (WET_KINDS.includes(kind)) return 'המודל מדבר על גשם, אבל המכ"ם רגוע כרגע. בכל זאת, קחו מטריה.';
  if (!isDay) return later ? `לילה יבש, אבל לקראת ${later} צפוי גשם. סיבוב לילה קצר עכשיו?` : 'לילה שקט ויבש. סיבוב אחרון ולישון.';
  if (temp < 10) return 'יבש אבל קר. מעיל לכם, סוודר לי.';
  if (temp >= 28) return 'חם! מים קרים לי, צל לכם, ואת הטיול נעשה לקראת ערב.';
  return later ? `יבש בחצי השעה הקרובה, אבל לקראת ${later} צפוי גשם. רצועה ויוצאים עכשיו!` : 'יבש לגמרי בחצי השעה הקרובה. יום מושלם לטיול איתי!';
}

function sticker({rs, kind, isDay}){
  if (rs.nowRate >= WET || rs.first || WET_KINDS.includes(kind) || kind === 'cloudy' || kind === 'fog') return 'rain';
  return isDay ? 'sun' : 'night';
}

// W: תחזית Open-Meteo (או null), rs: תוצאת renderRain
export function buddy(W, rs){
  const c = W?.current;
  const ctx = {rs, kind: c ? wmo(c.weather_code)[0] : 'cloudy', isDay: c ? c.is_day : 1, temp: c ? c.temperature_2m : 20, later: rainLater(W)};
  const v = sticker(ctx), img = $('buddyImg');
  if (img.dataset.v !== v){
    img.src = STICKER[v];
    img.dataset.v = v;
    img.style.animation = 'none'; img.offsetWidth; img.style.animation = '';   // הפעלת אנימציית הקפיצה מחדש
  }
  $('bText').textContent = message(ctx);
}

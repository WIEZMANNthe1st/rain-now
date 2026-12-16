// מה ויצמן אומר. מודול טהור, בלי DOM: משותף לבועה באתר ולווידג'ט
import {VERY_STRONG, rank} from './config.js?v=202612162328';
import {inMinutes} from './nowcast.js?v=202612162328';
import {hhmm} from './model.js?v=202612162328';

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

// rs: תוצאת decide, kind: סוג השמיים (skyNow), temp: null כשאין תחזית מודל, later: תוצאת rainLater
export function message({rs, kind, isDay, temp, later}){
  const {now} = rs, sure = now.wet && now.likely;
  if (sure && rank(now.rate) >= VERY_STRONG) return `בחוץ ${now.level[1]}. אני נשאר על הספה, ואתם לא יוצאים בלי מטריה.`;
  if (sure) return 'יורד עכשיו. מטריה, מעיל, ומגבת בשבילי כשחוזרים.';
  // "ייתכן שיורד": אותו זמן כמו בשורת ההסבר של הכרטיס, ולא זמן השורה הרטובה הבאה
  if (now.wet) return rs.coming ? `הגשם מגיע ${inMinutes(rs.coming.min)}, ואולי כבר מטפטף. קחו מטריה!` : 'אולי כבר מטפטף. קחו מטריה!';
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

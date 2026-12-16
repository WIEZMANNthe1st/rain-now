// מה יורד *עכשיו*, במקום אחד: הכותרת, אנימציית הבית, אייקון "עכשיו" וויצמן נגזרים מכאן,
// ומכאן שהם לא סותרים את כרטיס הגשם. מודול טהור, בלי DOM (ראו tests/sky.test.mjs).
//
// הכלל: על גשם עכשיו מחליט כרטיס הגשם (decide), לא קוד מזג האוויר של המודל.
//   רטוב            – שם העוצמה ואנימציית גשם
//   רק "ייתכן"      – "מעונן, ייתכן..." בלי אנימציית גשם
//   יבש             – הקוד של המודל; אם הוא קוד של גשם, "מעונן"
import {wmo, WET, WET_KINDS, kindWithRain} from './config.js?v=202612162252';

// האם השמש מעל האופק (קירוב טוב לכמה דקות)
export function isDaylight(lat, lon, now){
  const rad = Math.PI / 180, days = now / 86400e3 - 10957.5, g = (357.53 + .98560028 * days) * rad;   // ימים מאז 1.1.2000 בצהריים
  const L = (280.46 + .98564736 * days + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad, tilt = 23.44 * rad;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(L)), ra = Math.atan2(Math.cos(tilt) * Math.sin(L), Math.cos(L));
  const hour = (280.46 + 360.98564737 * days + lon) * rad - ra;
  return Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(hour) > Math.sin(-.83 * rad);
}

// מה מניחים כשאין תחזית מודל: מעונן (בלי להבטיח שמש), ויום או לילה לפי השעון
const CLOUDY = 3;
export const withoutModel = (lat, lon, now) => ({code: CLOUDY, day: isDaylight(lat, lon, now), temp: null});

// code: קוד מזג האוויר של המודל, rs: תוצאת decide. מחזיר {kind, text}
export function skyNow(code, rs){
  const [kind, text] = wmo(code), {now, radar} = rs;
  if (kind === 'snow') return {kind, text};   // המכ"ם לא מבחין בשלג חלש, נשארים עם המודל

  if (now.rate >= WET && now.likely){
    const name = kind === 'storm' ? text : now.level[1];
    const note = !radar ? ' (לפי התחזית)' : '';
    return {kind: kind === 'storm' ? kind : kindWithRain(3, now.rate), text: (now.fromModel ? 'כנראה ' : '') + name + note};
  }
  if (now.rate >= WET || now.hint) return {kind: 'cloudy', text: `מעונן, ${now.label}`};
  return WET_KINDS.includes(kind) ? {kind: 'cloudy', text: 'מעונן'} : {kind, text};
}

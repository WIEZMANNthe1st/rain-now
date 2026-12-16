// מה יורד *עכשיו*, במקום אחד: הכותרת, אנימציית הבית, אייקון "עכשיו" וויצמן נגזרים מכאן,
// ומכאן שהם לא סותרים את כרטיס הגשם. מודול טהור, בלי DOM (ראו tests/sky.test.mjs).
//
// הכלל: על גשם עכשיו מחליט כרטיס הגשם (decide), לא קוד מזג האוויר של המודל.
//   רטוב            – שם העוצמה ואנימציית גשם
//   רק "ייתכן"      – "מעונן, ייתכן..." בלי אנימציית גשם
//   יבש             – הקוד של המודל; אם הוא קוד של גשם, "מעונן"
import {wmo, WET, WET_KINDS, kindWithRain} from './config.js?v=202612162020';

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

// הכותרת של כרטיס הגשם באתר, מחולקת לשורות הווידג'ט: {title: עוצמה, when: מתי, short: מתי בקצרה}
import {WET} from '../js/config.js';
import {inMinutes} from '../js/nowcast.js';

const HALF_HOUR = {when: 'בחצי השעה הקרובה', short: 'בחצי שעה'};

export function headline(rs, sky){
  const {now, start, hint} = rs;
  if (now.rate >= WET){
    if (!now.likely) return {title: now.level[1], when: 'ייתכן שיורד עכשיו', short: 'ייתכן עכשיו'};
    const sure = now.fromModel ? 'כנראה ' : '';
    return {title: now.level[1], when: sure + 'יורד עכשיו', short: sure + 'עכשיו'};
  }
  if (start) return {title: start.name, when: (start.maybe ? 'ייתכן ' : '') + inMinutes(start.min), short: `${start.maybe ? 'ייתכן ב־' : 'בעוד '}${start.min} דק'`};
  if (hint) return {title: hint === 'rain' ? 'אולי גשם קל' : 'אולי טפטוף', ...HALF_HOUR};
  return {title: sky.kind === 'snow' ? 'שלג' : 'אין גשם', ...HALF_HOUR};
}

// "צפוי להתגבר" של האתר, בקצרה: {text: "חזק בעוד 20 דק'", now: הכותרת היא מה שבטוח יורד עכשיו}, או null
export function growth({trend, now}){
  if (trend?.kind !== 'grow') return null;
  const time = trend.min <= 1 ? 'בעוד דקה' : `בעוד ${trend.min}\u00a0דק'`;
  return {text: `${trend.name.replace('גשם ', '')} ${time}`, now: !now.fromModel};
}

// אין נתונים לחצי השעה הקרובה. age: הזמן מאז העדכון האחרון, במילישניות
export function outdatedHeadline(age){
  const h = Math.max(1, Math.round(age / 3600e3));
  if (h >= 24) return {title: 'לא מעודכן', when: 'עודכן לפני יותר מיום', short: 'מאתמול'};
  const ago = h === 1 ? 'לפני שעה' : h === 2 ? 'לפני שעתיים' : `לפני ${h} שעות`;
  return {title: 'לא מעודכן', when: 'עודכן ' + ago, short: ago};
}

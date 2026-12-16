// הכותרת של כרטיס הגשם באתר, מחולקת לשורות הווידג'ט: {title: עוצמה, when: מתי, short: מתי בקצרה}
import {LEVELS, WET, rank} from '../js/config.js';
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

// השיא בחצי השעה, רק כשהוא חזק ממה שבכותרת: {text: "חזק בעוד 20 דק'", now: הכותרת היא מה שבטוח יורד עכשיו}, או null
export function peak(rs){
  const wet = rs.now.rate >= WET, titled = wet ? rs.now.level[1] : rs.start?.name;
  if (!titled) return null;
  const top = rs.rows.slice(1).reduce((a, b) => rank(b.rate) > rank(a.rate) ? b : a);
  if (rank(top.rate) <= LEVELS.findIndex(l => l[1] === titled)) return null;
  return {text: `${top.likely ? '' : 'ייתכן '}${top.level[1].replace('גשם ', '')} בעוד ${top.L}\u00a0דק'`, now: wet && rs.now.likely && !rs.now.fromModel};
}

// אין נתונים לחצי השעה הקרובה. age: הזמן מאז העדכון האחרון, במילישניות
export function outdatedHeadline(age){
  const h = Math.max(1, Math.round(age / 3600e3));
  if (h >= 24) return {title: 'לא מעודכן', when: 'עודכן לפני יותר מיום', short: 'מאתמול'};
  const ago = h === 1 ? 'לפני שעה' : h === 2 ? 'לפני שעתיים' : `לפני ${h} שעות`;
  return {title: 'לא מעודכן', when: 'עודכן ' + ago, short: ago};
}

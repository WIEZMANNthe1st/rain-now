// ההחלטה מה להציג על הגשם בחצי השעה הקרובה: שילוב המכ"ם והמודל, מתי מתחיל ומתי נפסק.
// מודול טהור, בלי DOM, כדי שאפשר יהיה לבדוק אותו (ראו tests/nowcast.test.mjs)
import {LEADS, LEVELS, WET, level, compass} from './config.js?v=202612071905';

export const MODEL_WET = 0.5;     // מ"מ/שעה: מכאן מאמינים למודל כשהמכ"ם יבש
const MODEL_CAP = 1.4;            // ...אבל לכל היותר "גשם קל": גשם חזק יותר היה נראה במכ"ם
const DRY_RUN = 3;                // "נפסק" = לפחות 3 דקות יבשות ברצף
const START_WINDOW = 6;           // העוצמה בתחילת הגשם: המקסימום ב־5 הדקות הראשונות
const LIKELY_FRAC = 0.4;
// טפטוף לפני אזור גשם: אם המכ"ם רואה גשם מגיע תוך EDGE_MIN דקות, מספיק אות חלש של המודל
// (EDGE_MODEL ומעלה) כדי להניח שכבר מטפטף. בקצה הקדמי של הגשם מטפטף לפני שהמכ"ם רואה
const EDGE_MIN = 15, EDGE_MODEL = 0.2;          // בתחזית קדימה: פחות מ־40% מהאזור רטוב = "ייתכן" ולא ודאי

const rank = rate => LEVELS.indexOf(level(rate));   // מיקום בסולם: 0 = אין גשם

export const inMinutes = m => m <= 1 ? 'בעוד כדקה' : `בעוד כ־${m} דקות`;

// שורה לכל טווח: עכשיו, ואז 10/20/30 דקות.
// R: תוצאת radarForecast (או null), model: עוצמות המודל במ"מ/שעה לכל אחד מ־LEADS
function buildRows(R, model){
  const radar = !!(R && R.covered);
  const radarAt = [radar ? {rate: R.now, frac: R.nowFrac} : null, ...LEADS.map((L, i) => radar ? R.out[i] : null)];
  const modelAt = [model[0], ...model];
  return [0, ...LEADS].map((L, i) => {
    const rr = radarAt[i]?.rate ?? null, mm = modelAt[i];
    let rate = rr ?? mm ?? 0, fromModel = false;
    // גשם חלש מעננים נמוכים חומק לפעמים מהמכ"ם
    if (rr != null && rr < WET && mm >= MODEL_WET){ rate = Math.min(mm, MODEL_CAP); fromModel = true; }
    // בשורות קדימה העיגול רחב. אם רק חלק קטן ממנו רטוב, הגשם אולי יעבור לידך
    const likely = L === 0 || fromModel || rr == null || radarAt[i].frac >= LIKELY_FRAC;
    const name = level(rate)[1], wet = rate >= WET;
    const notes = [];
    if (radar) notes.push(rr >= WET ? `מכ"ם: כ־${rr.toFixed(1)} מ"מ/שעה, ${Math.round(radarAt[i].frac * 100)}% מהסביבה רטובה` : 'מכ"ם: לא רואה גשם');
    if (mm != null) notes.push(`מודל: ${mm < WET ? 'יבש' : mm.toFixed(1) + ' מ"מ/שעה'}`);
    return {L, rate, level: level(rate), label: wet && !likely ? `ייתכן ${name}` : name, likely: !wet || likely, notes, fromModel};
  });
}

// מתוך ציר הדקות של המכ"ם: מתי מתחיל הגשם (אם עכשיו יבש) או מתי ייפסק (אם עכשיו יורד)
export function timing(tl, nowRate){
  if (!tl) return {};
  if (nowRate < WET){
    const start = tl.findIndex((r, m) => m > 0 && r >= WET);
    return start < 0 ? {} : {start, startRate: Math.max(...tl.slice(start, start + START_WINDOW))};
  }
  const stop = tl.findIndex((r, m) => {
    const run = tl.slice(m, m + DRY_RUN);
    return m > 0 && run.length === DRY_RUN && run.every(v => v < WET);
  });
  return stop < 0 ? {} : {stop};
}

function source(R){
  if (!R) return 'המכ"ם לא זמין כרגע, מוצגת תחזית מודל בלבד';
  if (!R.covered) return 'אין כיסוי מכ"ם לנקודה, מוצגת תחזית מודל בלבד';
  return R.speed > 2 ? `הגשם בסביבה נע מכיוון ${compass(R.mv)} בכ־${Math.round(R.speed)} קמ"ש` : 'לפי המכ"ם ותחזית המודל';
}

// התוצאה: הכותרת, שורת ההסבר, השורות, ומה ויצמן והסצנה צריכים לדעת
export function decide(R, model){
  const radar = !!(R && R.covered);
  const rows = buildRows(R, model);
  let now = rows[0];
  const t = radar && !now.fromModel ? timing(R.timeline, now.rate) : {};

  // מכ"ם יבש מעליך, גשם מגיע בקרוב והמודל כבר מראה משהו: כנראה מטפטף
  let edge = null;
  if (t.start != null && t.start <= EDGE_MIN && model[0] >= EDGE_MODEL){
    edge = {min: t.start, name: level(t.startRate)[1]};
    const rate = Math.min(Math.max(model[0], WET), 0.4);
    now = rows[0] = {...now, rate, level: level(rate), label: level(rate)[1], fromModel: true, likely: true};
    delete t.start;
  }
  const nowRate = now.rate;
  // ציר הדקות בודק נקודה קטנה מעליך, השורות – אזור רחב יותר (וגם את המודל).
  // "צפוי להיפסק" רק אם גם כל השורות שאחרי יבשות. אחרת, אם בהמשך הגשם חלש יותר – "צפוי להיחלש"
  if (t.stop != null){
    const later = rows.filter(r => r.L >= t.stop && r.likely);
    const peak = Math.max(0, ...later.map(r => r.rate));
    if (peak >= WET){
      if (rank(peak) < rank(nowRate)) t.weaken = {min: t.stop, name: level(peak)[1]};
      delete t.stop;
    }
  }

  // "צפוי להתגבר": יורד עכשיו, ובהמשך צפוי (בוודאות סבירה) גשם בדרגה גבוהה יותר.
  // הדרגה לפי השורות, והזמן לפי ציר הדקות אם הוא מראה את ההתגברות, אחרת לפי השורה
  if (nowRate >= WET && !edge && t.stop == null && !t.weaken){
    const stronger = rows.slice(1).filter(r => r.likely && rank(r.rate) > rank(nowRate));
    if (stronger.length){
      const peak = stronger.reduce((a, b) => b.rate > a.rate ? b : a);
      const firstRow = stronger[0];
      const tl = radar && !now.fromModel ? R.timeline : null;
      const m = tl ? tl.findIndex((r, k) => k > 0 && k <= firstRow.L && rank(r) > rank(nowRate)) : -1;
      t.grow = {min: m > 0 ? m : firstRow.L, name: peak.level[1]};
    }
  }

  // ההתחלה לפי ציר הדקות (אם יש), אחרת לפי השורות
  const firstRow = rows.slice(1).find(r => r.rate >= WET);
  const start = t.start != null ? {min: t.start, name: level(t.startRate)[1], exact: true}
    : firstRow ? {min: firstRow.L, name: firstRow.label, exact: false} : null;

  let verdict;
  if (nowRate >= WET) verdict = `${now.fromModel ? 'כנראה ' : ''}יורד עכשיו ${now.level[1]}`;
  else if (start) verdict = `${start.name} ${start.exact ? 'מתחיל ' : ''}${inMinutes(start.min)}`;
  else verdict = 'לא צפוי גשם בחצי השעה הקרובה';

  let sub = edge ? `לפי המכ"ם, ${edge.name === 'טפטוף' ? 'הגשם' : edge.name} יגיע ${inMinutes(edge.min)}. המודל מראה שכבר מטפטף לפניו.`
    : now.fromModel ? 'המכ"ם לא רואה גשם מעליך, אבל המודל כן. גשם חלש מעננים נמוכים חומק לפעמים מהמכ"ם.' : source(R);
  if (t.stop != null) sub = `צפוי להיפסק ${inMinutes(t.stop)}. ${sub}`;
  else if (t.weaken) sub = `צפוי להיחלש ל${t.weaken.name} ${inMinutes(t.weaken.min)}. ${sub}`;
  else if (t.grow) sub = `צפוי להתגבר ל${t.grow.name} ${inMinutes(t.grow.min)}. ${sub}`;

  const worst = Math.max(...rows.map(r => r.rate));
  return {
    rows, verdict, sub, radar,
    accent: worst >= WET ? level(worst)[2] : null,
    nowRate, first: start ? start.min : null, firstLv: start ? start.name : null
  };
}

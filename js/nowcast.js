// ההחלטה מה להציג על הגשם בחצי השעה הקרובה: שילוב המכ"ם והמודל, מתי מתחיל ומתי נפסק.
// מודול טהור, בלי DOM, כדי שאפשר יהיה לבדוק אותו (ראו tests/nowcast.test.mjs)
import {LEADS, WET, level, compass} from './config.js?v=202612071031';

export const MODEL_WET = 0.5;     // מ"מ/שעה: מכאן מאמינים למודל כשהמכ"ם יבש
const MODEL_CAP = 1.4;            // ...אבל לכל היותר "גשם קל": גשם חזק יותר היה נראה במכ"ם
const DRY_RUN = 3;                // "נפסק" = לפחות 3 דקות יבשות ברצף
const START_WINDOW = 6;           // העוצמה בתחילת הגשם: המקסימום ב־5 הדקות הראשונות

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
    const notes = [];
    if (radar) notes.push(rr >= WET ? `מכ"ם: כ־${rr.toFixed(1)} מ"מ/שעה, ${Math.round(radarAt[i].frac * 100)}% מהסביבה רטובה` : 'מכ"ם: לא רואה גשם');
    if (mm != null) notes.push(`מודל: ${mm < WET ? 'יבש' : mm.toFixed(1) + ' מ"מ/שעה'}`);
    return {L, rate, level: level(rate), notes, fromModel};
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
  const now = rows[0], nowRate = now.rate;

  const t = radar && !now.fromModel ? timing(R.timeline, nowRate) : {};
  // "צפוי להיפסק" לפי המכ"ם, אלא אם המודל צופה בהמשך גשם שהמכ"ם לא רואה. אז זו לכל היותר הפוגה
  if (t.stop != null && rows.some(r => r.L >= t.stop && r.fromModel)) delete t.stop;

  // ההתחלה לפי ציר הדקות (אם יש), אחרת לפי השורות
  const firstRow = rows.slice(1).find(r => r.rate >= WET);
  const start = t.start != null ? {min: t.start, name: level(t.startRate)[1], exact: true}
    : firstRow ? {min: firstRow.L, name: firstRow.level[1], exact: false} : null;

  let verdict;
  if (nowRate >= WET) verdict = `${now.fromModel ? 'כנראה ' : ''}יורד עכשיו ${now.level[1]}`;
  else if (start) verdict = `${start.name} ${start.exact ? 'מתחיל ' : ''}${inMinutes(start.min)}`;
  else verdict = 'לא צפוי גשם בחצי השעה הקרובה';

  let sub = now.fromModel ? 'המכ"ם לא רואה גשם מעליך, אבל המודל כן. גשם חלש מעננים נמוכים חומק לפעמים מהמכ"ם.' : source(R);
  if (t.stop != null) sub = `צפוי להיפסק ${inMinutes(t.stop)}. ${sub}`;

  const worst = Math.max(...rows.map(r => r.rate));
  return {
    rows, verdict, sub, radar,
    accent: worst >= WET ? level(worst)[2] : null,
    nowRate, first: start ? start.min : null, firstLv: start ? start.name : null
  };
}

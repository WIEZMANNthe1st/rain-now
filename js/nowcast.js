// ההחלטה מה להציג על הגשם בחצי השעה הקרובה: שילוב המכ"ם והמודל, מתי מתחיל, נפסק, נחלש או מתגבר.
// מודול טהור, בלי DOM, כדי שאפשר יהיה לבדוק אותו (ראו tests/nowcast.test.mjs).
//
// השלבים ב־decide:
//   1. buildRows   – שורה לכל טווח (עכשיו, 10, 20, 30) משילוב המכ"ם והמודל
//   2. timing      – ציר הדקות של המכ"ם: מתי מתחיל / נפסק בנקודה מעליך
//   3. leadingEdge – גשם מגיע בקרוב: כבר מטפטף לפניו ("כנראה" לפי המודל, "ייתכן" לפי המכ"ם בלבד)
//   4. trend       – אם יורד: צפוי להיפסק / להיחלש / להתגבר
//   5. startOf     – אם יבש: מתי מתחיל
//   6. טקסטים     – כותרת ושורת הסבר
import {LEADS, WET, MOVING_KMH, level, rank, compass} from './config.js?v=202612162252';

// ---- ספים ----
export const MODEL_WET = 0.5;   // מ"מ/שעה: מכאן מאמינים למודל כשהמכ"ם יבש (גשם מעננים נמוכים חומק מהמכ"ם)
export const MODEL_HINT = 0.2;  // המכ"ם יבש והמודל מכאן ועד MODEL_WET: "ייתכן גשם קל" ומטריה. מתחת: "ייתכן טפטוף"
const MODEL_CAP = 1.4;          // ...אבל לכל היותר "גשם קל": גשם חזק יותר היה נראה במכ"ם
const LIKELY_FRAC = 0.4;        // בשורות קדימה: פחות מ־40% מהאזור רטוב = "ייתכן", לא ודאי
const DRY_RUN = 3;              // "נפסק" = לפחות 3 דקות יבשות ברצף
const GROW_RUN = 3;             // "מתגבר" = לפחות 3 דקות ברצף בדרגה גבוהה יותר בציר הדקות
const START_WINDOW = 6;         // העוצמה בתחילת הגשם: המקסימום ב־5 הדקות הראשונות
const EDGE_MIN = 15;            // טפטוף לפני אזור גשם: הגשם במכ"ם מגיע תוך 15 דקות
const EDGE_MODEL = 0.2;         // ...והמודל מראה לפחות 0.2 מ"מ/שעה
const EDGE_RATE_MAX = 0.4;      // ...אז מניחים טפטוף (לכל היותר 0.4 מ"מ/שעה)
// גם כשהמודל יבש: טפטוף חלש מקדים לעיתים את מה שהמכ"ם רואה בכמה ק"מ (טיפות קטנות, עננים נמוכים מתחת לקרן)
const EDGE_KM = 6;              // הגשם במכ"ם במרחק של עד 6 ק"מ ומתקרב...
const EDGE_RADAR_MIN = 5;       // ...ובמרחק של לפחות 5 דקות: קרוב יותר, עדיף "מתחיל בעוד כ־X דקות" המדויק

const isWet = rate => rate >= WET;

// המכ"ם יבש והמודל מראה משהו חלש מכדי להאמין לו: רמז בלבד. null | 'drizzle' | 'rain'
const hintOf = mm => !isWet(mm ?? 0) ? null : mm >= MODEL_HINT ? 'rain' : 'drizzle';
const HINT_TEXT = {drizzle: 'ייתכן טפטוף', rain: 'ייתכן גשם קל'};

export const inMinutes = m => m <= 1 ? 'בעוד כדקה' : `בעוד כ־${m} דקות`;

// ---- 1. שורות ----
function makeRow(L, rate, {fromModel = false, likely = true, notes = []} = {}){
  const lv = level(rate), wet = isWet(rate);
  return {L, rate, level: lv, label: wet && !likely ? `ייתכן ${lv[1]}` : lv[1], likely: !wet || likely, notes, fromModel};
}

// R: תוצאת project (או null, או {covered: false}), model: עוצמות המודל במ"מ/שעה לכל אחד מ־LEADS
function buildRows(R, model){
  const radar = !!(R && R.covered);
  const radarAt = [radar ? {rate: R.now, frac: R.nowFrac} : null, ...LEADS.map((L, i) => radar ? R.out[i] : null)];
  const modelAt = [model[0], ...model];
  return [0, ...LEADS].map((L, i) => {
    const rr = radarAt[i]?.rate ?? null, mm = modelAt[i];
    const fromModel = rr != null && !isWet(rr) && mm >= MODEL_WET;
    const rate = fromModel ? Math.min(mm, MODEL_CAP) : (rr ?? mm ?? 0);
    // בשורות קדימה העיגול רחב. אם רק חלק קטן ממנו רטוב, הגשם אולי יעבור לידך
    const likely = L === 0 || fromModel || rr == null || radarAt[i].frac >= LIKELY_FRAC;
    const notes = [];
    if (radar) notes.push(isWet(rr) ? `מכ"ם: כ־${rr.toFixed(1)} מ"מ/שעה, ${Math.round(radarAt[i].frac * 100)}% מהסביבה רטובה` : 'מכ"ם: לא רואה גשם');
    if (mm != null) notes.push(`מודל: ${isWet(mm) ? mm.toFixed(1) + ' מ"מ/שעה' : 'יבש'}`);
    const row = makeRow(L, rate, {fromModel, likely, notes});
    const hint = isWet(rate) ? null : hintOf(mm);
    return hint ? {...row, hint, label: HINT_TEXT[hint]} : row;
  });
}

// ---- 2. ציר הדקות של המכ"ם (נקודה קטנה מעליך) ----
// אם עכשיו יבש: מתי מתחיל ובאיזו עוצמה. אם יורד: מתי נפסק
export function timing(tl, nowRate){
  if (!tl) return {};
  if (!isWet(nowRate)){
    const start = tl.findIndex((r, m) => m > 0 && isWet(r));
    return start < 0 ? {} : {start, startRate: Math.max(...tl.slice(start, start + START_WINDOW))};
  }
  const stop = tl.findIndex((r, m) => {
    const run = tl.slice(m, m + DRY_RUN);
    return m > 0 && run.length === DRY_RUN && run.every(v => !isWet(v));
  });
  return stop < 0 ? {} : {stop};
}

// ---- 3. טפטוף לפני אזור גשם ----
// מחזיר {now: שורת "עכשיו" חדשה, coming: הגשם שבדרך, by: 'model' | 'radar'}, או null.
// by='model': המודל מראה טפטוף ("כנראה"). by='radar': המודל יבש, אבל הגשם במכ"ם קרוב ומתקרב ("ייתכן")
function leadingEdge(now, t, model, R){
  if (t.start == null || t.start > EDGE_MIN) return null;
  const coming = {min: t.start, name: level(t.startRate)[1]};
  if (model[0] >= EDGE_MODEL){
    const rate = Math.min(Math.max(model[0], WET), EDGE_RATE_MAX);
    return {now: makeRow(0, rate, {fromModel: true, notes: now.notes}), coming, by: 'model'};
  }
  const speed = R?.speed ?? 0, km = t.start * speed / 60;
  if (t.start < EDGE_RADAR_MIN || speed <= MOVING_KMH || km > EDGE_KM) return null;
  return {now: makeRow(0, WET, {likely: false, notes: now.notes}), coming, by: 'radar'};
}

// ---- 4. מגמה כשיורד ----
// ציר הדקות בודק נקודה קטנה מעליך, השורות – אזור רחב יותר וגם את המודל. לכן "להיפסק" רק אם
// כל השורות שאחרי יבשות (או "ייתכן"); אם בהמשך גשם חלש יותר – "להיחלש"
function stopOrWeaken(rows, now, stopMin){
  if (stopMin == null) return null;
  const later = rows.filter(r => r.L >= stopMin && r.likely);
  const peak = Math.max(0, ...later.map(r => r.rate));
  if (!isWet(peak)) return {kind: 'stop', min: stopMin};
  if (rank(peak) < rank(now.rate)) return {kind: 'weaken', min: stopMin, name: level(peak)[1]};
  return null;
}

// "להתגבר": בהמשך צפוי (בוודאות סבירה) גשם בדרגה גבוהה יותר. הדרגה – הגבוהה ביותר בשורות;
// הזמן – לפי ציר הדקות אם הוא מראה התגברות שנמשכת, אחרת לפי השורה הראשונה.
// שורה שבאה מהמודל (המכ"ם לא רואה שם גשם) לא מספיקה: כשהמכ"ם רואה גשם עכשיו, המודל השעתי
// מגזים בדרך כלל, ו"צפוי להתגבר" על סמך מכ"ם יבש לא הגיוני
function grow(rows, now, timeline){
  const stronger = rows.slice(1).filter(r => r.likely && !r.fromModel && rank(r.rate) > rank(now.rate));
  if (!stronger.length) return null;
  const peak = stronger.reduce((a, b) => b.rate > a.rate ? b : a), first = stronger[0];
  // קפיצה של דקה-שתיים בנקודה מעליך היא רעש בתוך הטפטוף, לא התגברות
  const m = timeline ? timeline.findIndex((r, k) => {
    const run = timeline.slice(k, k + GROW_RUN);
    return k > 0 && k <= first.L && run.length === GROW_RUN && run.every(v => rank(v) > rank(now.rate));
  }) : -1;
  return {kind: 'grow', min: m > 0 ? m : first.L, name: peak.level[1]};
}

// כשמתגבר לפי ציר הדקות, שורה מאותה דקה והלאה שעדיין חלשה ממנו (העיגול הרחב עוד מראה את החלש)
// מקבלת את דרגת ציר הדקות כ"ייתכן", כדי שהפסים לא יסתרו את הכותרת
function alignGrowth(rows, tr, timeline){
  if (tr?.kind !== 'grow' || !timeline) return;
  for (const [i, r] of rows.entries()){
    const tl = timeline[r.L];
    if (r.L < tr.min || tl == null || rank(tl) <= rank(r.rate)) continue;
    rows[i] = makeRow(r.L, tl, {likely: false, notes: [...r.notes, `על המסלול מעליך: כ־${tl.toFixed(1)} מ"מ/שעה`]});
  }
}

const trend = (rows, now, stopMin, timeline) => stopOrWeaken(rows, now, stopMin) ?? grow(rows, now, timeline);

const TREND_TEXT = {
  stop: t => `צפוי להיפסק ${inMinutes(t.min)}.`,
  weaken: t => `צפוי להיחלש ל${t.name} ${inMinutes(t.min)}.`,
  grow: t => `צפוי להתגבר ל${t.name} ${inMinutes(t.min)}.`
};

// ---- 5. התחלה: לפי ציר הדקות אם יש, אחרת לפי השורות ----
function startOf(rows, startMin, startRate){
  if (startMin != null) return {min: startMin, name: level(startRate)[1], maybe: false, exact: true};
  const row = rows.slice(1).find(r => isWet(r.rate));
  return row ? {min: row.L, name: row.level[1], maybe: !row.likely, exact: false} : null;
}

// ---- 6. טקסטים ----
function source(R){
  if (!R) return 'המכ"ם לא זמין כרגע, מוצגת תחזית מודל בלבד';
  if (!R.covered) return 'אין כיסוי מכ"ם לנקודה, מוצגת תחזית מודל בלבד';
  return R.speed > MOVING_KMH ? `הגשם בסביבה נע מכיוון ${compass(R.mv)} בכ־${Math.round(R.speed)} קמ"ש` : 'לפי המכ"ם ותחזית המודל';
}

function verdictText(now, start, edge, hint){
  if (edge?.by === 'radar') return `ייתכן שיורד עכשיו ${now.level[1]}`;
  if (isWet(now.rate)) return `${now.fromModel ? 'כנראה ' : ''}יורד עכשיו ${now.level[1]}`;
  if (start) return `${start.maybe ? 'ייתכן ' : ''}${start.name} ${start.exact ? 'מתחיל ' : ''}${inMinutes(start.min)}`;
  if (hint) return `${HINT_TEXT[hint]} בחצי השעה הקרובה`;
  return 'לא צפוי גשם בחצי השעה הקרובה';
}

const EDGE_WHY = {
  model: 'המודל מראה שכבר מטפטף לפניו.',
  radar: 'טפטוף חלש מגיע לפעמים לפני מה שהמכ"ם רואה.'
};

function subText(R, now, edge, tr, hintOnly){
  const c = edge?.coming;
  const base = edge ? `לפי המכ"ם, ${c.name === 'טפטוף' ? 'הגשם' : c.name} יגיע ${inMinutes(c.min)}. ${EDGE_WHY[edge.by]}`
    : now.fromModel ? 'המכ"ם לא רואה גשם מעליך, אבל המודל כן. גשם חלש מעננים נמוכים חומק לפעמים מהמכ"ם.'
    : hintOnly ? `המכ"ם לא רואה גשם מעליך, והמודל מראה מעט מאוד.${R.speed > MOVING_KMH ? ` ${source(R)}.` : ''}`
    : source(R);
  return tr ? `${TREND_TEXT[tr.kind](tr)} ${base}` : base;
}

// ---- החלטה ----
// מחזיר את הכותרת, שורת ההסבר, השורות, ומה ויצמן, הסצנה והכרטיס השעתי צריכים לדעת
export function decide(R, model){
  const radar = !!(R && R.covered);
  const rows = buildRows(R, model);
  const timeline = radar && !rows[0].fromModel ? R.timeline : null;
  const t = timing(timeline, rows[0].rate);

  const edge = leadingEdge(rows[0], t, model, R);
  if (edge) rows[0] = edge.now;
  const now = rows[0], wetNow = isWet(now.rate);

  const tr = wetNow && !edge ? trend(rows, now, t.stop, timeline) : null;
  alignGrowth(rows, tr, timeline);
  const start = startOf(rows, edge ? null : t.start, t.startRate);   // כשמטפטף בקצה, הגשם שבדרך כבר בשורת ההסבר

  // הרמז החזק ביותר בחצי השעה, רק כשאף שורה לא רטובה
  const hints = rows.map(r => r.hint);
  const hint = wetNow || start ? null : hints.includes('rain') ? 'rain' : hints.includes('drizzle') ? 'drizzle' : null;

  const worst = Math.max(...rows.map(r => r.rate));
  return {
    rows, radar,
    verdict: verdictText(now, wetNow ? null : start, edge, hint),
    sub: subText(R, now, edge, tr, !!hint),
    accent: isWet(worst) ? level(worst)[2] : null,
    nowRate: now.rate,
    now,    // השורה של "עכשיו": ממנה הכותרת, הסצנה והאייקון (ראו sky.js)
    hint,
    coming: edge ? edge.coming : null,   // מטפטף לפני אזור גשם: מתי הגשם עצמו מגיע
    trend: tr,   // כשיורד: {kind: 'stop' | 'weaken' | 'grow', min, name}, או null
    start,  // מתי ומה מתחיל: {min, name, maybe}, או null
    dry: !wetNow && !start && !hint   // אין שום סימן לגשם בחצי השעה
  };
}

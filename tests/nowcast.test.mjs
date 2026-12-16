// בדיקות ללוגיקת ההחלטה. הרצה: node --test tests/
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decide, timing} from '../js/nowcast.js';
import {compass, level, mmPerHour} from '../js/config.js';

// תוצאת מכ"ם מדומה: עוצמה עכשיו, בשורות 10/20/30, ציר דקות, ותנועה מזרחה
const radar = ({now = 0, out = [0, 0, 0], timeline = Array(31).fill(now), speed = 37} = {}) => ({
  covered: true, now, nowFrac: now ? 1 : 0, speed, mv: {dx: 6, dy: 0}, timeline,
  out: out.map((rate, i) => ({L: (i + 1) * 10, rate, frac: rate ? 1 : 0}))
});
const dryModel = [0, 0, 0];

test('יבש לגמרי', () => {
  const v = decide(radar(), dryModel);
  assert.equal(v.verdict, 'לא צפוי גשם בחצי השעה הקרובה');
  assert.equal(v.start, null);
  assert.equal(v.accent, null);
});

test('גשם שמגיע בעוד 3 דקות מוצג לפי ציר הדקות, לא "בעוד 10"', () => {
  const timeline = Array.from({length: 31}, (_, m) => m >= 3 ? 1 : 0);
  const v = decide(radar({timeline, out: [1, 1, 1]}), dryModel);
  assert.equal(v.verdict, 'גשם קל מתחיל בעוד כ־3 דקות');
  assert.equal(v.start.min, 3);
});

test('גשם שנפסק: "צפוי להיפסק" כשגם המודל יבש', () => {
  const timeline = Array.from({length: 31}, (_, m) => m < 9 ? 1 : 0);
  const v = decide(radar({now: 1, timeline}), dryModel);
  assert.match(v.sub, /^צפוי להיפסק בעוד כ־9 דקות\./);
});

test('לא "צפוי להיפסק" כשהמודל צופה גשם שהמכ"ם לא רואה', () => {
  const timeline = Array.from({length: 31}, (_, m) => m < 9 ? 1 : 0);
  const v = decide(radar({now: 1, timeline}), [1.2, 1.2, 1.2]);
  assert.doesNotMatch(v.sub, /צפוי להיפסק/);
});

test('מכ"ם יבש ומודל רטוב: "כנראה", ולכל היותר גשם קל', () => {
  const v = decide(radar(), [2.8, 2.8, 2.8]);
  assert.equal(v.verdict, 'כנראה יורד עכשיו גשם קל');
  assert.ok(v.rows.every(r => r.fromModel && r.rate <= 1.4));
});

test('מודל חלש מתחת לסף לא גובר על מכ"ם יבש', () => {
  const v = decide(radar(), [0.3, 0.3, 0.3]);
  assert.equal(v.verdict, 'ייתכן גשם קל בחצי השעה הקרובה');
  assert.equal(v.now.rate, 0);
  assert.equal(v.accent, null);
});

test('בלי מכ"ם: לפי המודל בלבד', () => {
  const v = decide(null, [2, 3, 3]);
  assert.equal(v.radar, false);
  assert.equal(v.verdict, 'יורד עכשיו גשם בינוני');
  assert.match(v.sub, /המכ"ם לא זמין/);
});

test('אין כיסוי מכ"ם', () => {
  const v = decide({covered: false}, dryModel);
  assert.match(v.sub, /אין כיסוי מכ"ם/);
});

test('נקודה מעליך מתייבשת אבל באזור עדיין טפטוף: "צפוי להיחלש", לא "להיפסק"', () => {
  const timeline = Array.from({length: 31}, (_, m) => m < 6 ? 0.6 : 0);
  const v = decide(radar({now: 0.6, timeline, out: [0.3, 0.3, 0.8]}), dryModel);
  assert.doesNotMatch(v.sub, /צפוי להיפסק/);
  assert.doesNotMatch(v.sub, /צפוי להיחלש/);   // ב־30 דקות שוב גשם קל, כמו עכשיו: לא החלשות
  const w = decide(radar({now: 0.6, timeline, out: [0.3, 0.3, 0.3]}), dryModel);
  assert.match(w.sub, /^צפוי להיחלש לטפטוף בעוד כ־6 דקות\./);
});

test('גשם בחלק קטן מהאזור קדימה: "ייתכן", ולא חוסם "צפוי להיפסק"', () => {
  const timeline = Array.from({length: 31}, (_, m) => m < 9 ? 1.3 : 0);
  const R = radar({now: 1.3, timeline, out: [1.3, 0, 0]});
  R.out[0].frac = 0.29;
  const v = decide(R, dryModel);
  assert.equal(v.rows[1].label, 'ייתכן גשם קל');
  assert.match(v.sub, /^צפוי להיפסק בעוד כ־9 דקות\./);
});

test('גשם קל עכשיו ובינוני בהמשך: "צפוי להתגבר"', () => {
  const timeline = Array.from({length: 31}, (_, m) => m < 7 ? 1 : 4);
  const v = decide(radar({now: 1, timeline, out: [4, 9, 4]}), dryModel);
  assert.match(v.sub, /^צפוי להתגבר לגשם חזק בעוד כ־7 דקות\./);   // הדרגה הגבוהה ביותר, מתי שמתחילה ההתגברות
});

test('מתגבר בעוד 9 דקות: גם שורת 10 דקות מראה "ייתכן גשם קל", לא טפטוף', () => {
  // המקרה מ־8.12: טפטוף עכשיו, בציר הדקות גשם קל מדקה 9, העיגול של 10 דקות עוד טפטוף, ב־20 ו־30 גשם קל
  const timeline = Array.from({length: 31}, (_, m) => m < 9 ? 0.2 : 0.8);
  const v = decide(radar({now: 0.2, timeline, out: [0.3, 0.8, 0.8], speed: 23}), dryModel);
  assert.match(v.sub, /^צפוי להתגבר לגשם קל בעוד כ־9 דקות\./);
  assert.equal(v.rows[1].label, 'ייתכן גשם קל');
  assert.equal(v.rows[2].label, 'גשם קל');
});

test('התגברות רק באזור קטן ("ייתכן") לא מוכרזת', () => {
  const R = radar({now: 1, out: [4, 1, 1]}); R.out[0].frac = 0.2;
  assert.doesNotMatch(decide(R, dryModel).sub, /צפוי להתגבר/);
});

test('טפטוף עכשיו, המכ"ם יבש קדימה והמודל לבד רטוב: לא "צפוי להתגבר"', () => {
  // המקרה מהמסך: טפטוף ~0.5 (רגע מתחת לסף של גשם קל), ב־10 "ייתכן טפטוף", ב־20 רק המודל (1.4), וקפיצה רגעית בציר הדקות בדקה 4
  const timeline = Array.from({length: 31}, (_, m) => m === 4 ? 0.55 : m < 15 ? 0.45 : 0);
  const R = radar({now: 0.45, timeline, out: [0.45, 0, 0.45]});
  R.out[0].frac = 0.36; R.out[2].frac = 0.2;
  const v = decide(R, [1.4, 1.4, 1.4]);
  assert.equal(v.verdict, 'יורד עכשיו טפטוף');
  assert.doesNotMatch(v.sub, /צפוי להתגבר/);
});

test('קפיצה של דקה בציר הדקות לא קובעת את זמן ההתגברות', () => {
  const timeline = Array.from({length: 31}, (_, m) => m === 4 ? 4 : m < 12 ? 1 : 4);
  const v = decide(radar({now: 1, timeline, out: [1, 4, 4]}), dryModel);
  assert.match(v.sub, /^צפוי להתגבר לגשם בינוני בעוד כ־12 דקות\./);
});

test('גשם מגיע בעוד 12 דקות ומודל חלש: "כנראה יורד עכשיו טפטוף"', () => {
  const timeline = Array.from({length: 31}, (_, m) => m >= 12 ? 1 : 0);
  const v = decide(radar({timeline, out: [0, 1, 1]}), [0.4, 0.4, 0.8]);
  assert.equal(v.verdict, 'כנראה יורד עכשיו טפטוף');
  assert.match(v.sub, /^לפי המכ"ם, גשם קל יגיע בעוד כ־12 דקות/);
});

test('מודל יבש, גשם במכ"ם בעוד 15 דקות וכ־6 ק"מ: "ייתכן שיורד עכשיו טפטוף"', () => {
  // המקרה מ־8.12: המכ"ם הראה טפטוף בעוד 15 דקות (23 קמ"ש), המודל יבש, ובפועל כבר טפטף
  const timeline = Array.from({length: 31}, (_, m) => m >= 15 ? 0.2 : 0);
  const R = radar({timeline, out: [0.2, 0.6, 0.6], speed: 23});
  R.out[0].frac = 0.31;
  const v = decide(R, dryModel);
  assert.equal(v.verdict, 'ייתכן שיורד עכשיו טפטוף');
  assert.equal(v.rows[0].label, 'ייתכן טפטוף');
  assert.match(v.sub, /^לפי המכ"ם, הגשם יגיע בעוד כ־15 דקות\. טפטוף חלש/);
});

test('מודל יבש וגשם במכ"ם רחוק מ־6 ק"מ: עדיין "מתחיל בעוד"', () => {
  const timeline = Array.from({length: 31}, (_, m) => m >= 12 ? 1 : 0);
  const v = decide(radar({timeline, out: [0, 1, 1], speed: 40}), dryModel);   // 8 ק"מ
  assert.equal(v.verdict, 'גשם קל מתחיל בעוד כ־12 דקות');
});

test('מודל יבש וגשם שכמעט לא זז: לא מניחים טפטוף', () => {
  const timeline = Array.from({length: 31}, (_, m) => m >= 8 ? 1 : 0);
  const v = decide(radar({timeline, out: [1, 1, 1], speed: 1}), dryModel);
  assert.equal(v.verdict, 'גשם קל מתחיל בעוד כ־8 דקות');
});

test('גשם רחוק (מעל 15 דקות) לא מפעיל את כלל הטפטוף', () => {
  const timeline = Array.from({length: 31}, (_, m) => m >= 20 ? 1 : 0);
  const v = decide(radar({timeline, out: [0, 1, 1]}), [0.4, 0.4, 0.4]);
  assert.equal(v.verdict, 'גשם קל מתחיל בעוד כ־20 דקות');
});

test('הפוגה של פחות מ־3 דקות היא לא הפסקה', () => {
  const tl = Array.from({length: 31}, (_, m) => (m === 5 || m === 6) ? 0 : 1);
  assert.deepEqual(timing(tl, 1), {});
});

test('כיוון: תנועה מזרחה = מגיע ממערב', () => {
  assert.equal(compass({dx: 6, dy: 0}), 'מערב');
  assert.equal(compass({dx: 0, dy: 6}), 'צפון');   // y גדל דרומה
});

test('סולם העוצמות', () => {
  assert.equal(level(0.05)[1], 'אין גשם');
  assert.equal(level(1)[1], 'גשם קל');
  assert.equal(level(1.6)[1], 'גשם בינוני');
  assert.equal(level(30)[1], 'גשם חזק מאוד');
  assert.equal(mmPerHour(5), 0);
  assert.ok(mmPerHour(45) > 20);
});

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
  assert.equal(v.first, null);
  assert.equal(v.accent, null);
});

test('גשם שמגיע בעוד 3 דקות מוצג לפי ציר הדקות, לא "בעוד 10"', () => {
  const timeline = Array.from({length: 31}, (_, m) => m >= 3 ? 1 : 0);
  const v = decide(radar({timeline, out: [1, 1, 1]}), dryModel);
  assert.equal(v.verdict, 'גשם קל מתחיל בעוד כ־3 דקות');
  assert.equal(v.first, 3);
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
  assert.equal(v.verdict, 'לא צפוי גשם בחצי השעה הקרובה');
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

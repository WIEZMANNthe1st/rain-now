// בדיקות עקביות על אלפי מצבים אקראיים: מה שכתוב בכותרת ובשורת ההסבר לא סותר את השורות.
// הרצה: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decide} from '../js/nowcast.js';
import {WET} from '../js/config.js';

// מחולל מצבים אקראי עם זרע קבוע (כדי שכישלון יהיה ניתן לשחזור)
function* cases(n = 20000, seed = 7){
  const r = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const rate = () => { const x = r(); return x < .45 ? 0 : x < .6 ? r() * .5 : x < .8 ? r() * 3 : x < .95 ? r() * 20 : r() * 60; };
  for (let i = 0; i < n; i++){
    const k = r();
    let R = null;
    if (k < .1) R = {covered: false};
    else if (k < .8){
      let cur = rate(); const timeline = [];
      for (let m = 0; m <= 30; m++){ if (r() < .12) cur = rate(); timeline.push(cur); }
      R = {covered: true, now: r() < .7 ? timeline[0] : rate(), nowFrac: r(), speed: r() * 60, mv: {dx: r() * 12 - 6, dy: r() * 12 - 6}, timeline,
           out: [10, 20, 30].map(L => ({L, rate: r() < .6 ? timeline[L] : rate(), frac: r()}))};
    }
    const model = [0, 0, 0].map(() => r() < .15 ? null : (r() < .3 ? r() * .6 : rate()));
    yield {R, model, v: decide(R, model)};
  }
}

const minutes = (text, word) => { const m = text.match(new RegExp(`${word} .*?בעוד כ(?:־(\\d+) דקות|דקה)`)); return m ? +(m[1] ?? 1) : null; };

test('"יורד עכשיו" רק כששורת עכשיו רטובה, ולהפך', () => {
  for (const {v} of cases()) assert.equal(v.verdict.includes('יורד עכשיו'), v.rows[0].rate >= WET, v.verdict);
});

test('"צפוי להיפסק" רק כשכל השורות שאחרי (הוודאיות) יבשות', () => {
  for (const {v} of cases()){
    const m = minutes(v.sub, 'צפוי להיפסק');
    if (m == null) continue;
    for (const r of v.rows) if (r.L >= m && r.likely) assert.ok(r.rate < WET, `${v.sub} / ${r.L}: ${r.label}`);
  }
});

test('לכל היותר מגמה אחת: להיפסק / להיחלש / להתגבר', () => {
  for (const {v} of cases()){
    const n = ['צפוי להיפסק', 'צפוי להיחלש', 'צפוי להתגבר'].filter(w => v.sub.includes(w)).length;
    assert.ok(n <= 1, v.sub);
  }
});

test('מגמה מופיעה רק כשיורד עכשיו', () => {
  for (const {v} of cases()) if (/צפוי ל(היפסק|היחלש|התגבר)/.test(v.sub)) assert.ok(v.rows[0].rate >= WET, v.sub);
});

test('"להתגבר" רק כשיש בהמשך שורה ודאית בדרגה גבוהה יותר', () => {
  for (const {v} of cases()){
    if (!v.sub.includes('צפוי להתגבר')) continue;
    assert.ok(v.rows.slice(1).some(r => r.likely && r.rate > v.rows[0].rate), v.sub);
  }
});

test('צבע המסגרת רק כשיש גשם באחת השורות', () => {
  for (const {v} of cases()) assert.equal(v.accent != null, v.rows.some(r => r.rate >= WET));
});

test('"מתחיל בעוד" רק כשעכשיו יבש, והזמן בתוך חצי השעה', () => {
  for (const {v} of cases()){
    const m = minutes(v.verdict, 'מתחיל');
    if (m == null) continue;
    assert.ok(v.rows[0].rate < WET && m >= 1 && m <= 30, v.verdict);
  }
});

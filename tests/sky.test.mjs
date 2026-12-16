// הכותרת, האנימציה וויצמן לא סותרים את כרטיס הגשם. הרצה: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decide} from '../js/nowcast.js';
import {skyNow, isDaylight} from '../js/sky.js';
import {message} from '../js/says.js';
import {WET} from '../js/config.js';

const radar = (now = 0, timeline = Array(31).fill(now), speed = 12) => ({covered: true, now, nowFrac: now ? 1 : 0, speed, mv: {dx: 6, dy: 0}, timeline,
  out: [10, 20, 30].map(L => ({L, rate: timeline[L], frac: timeline[L] ? 1 : 0}))});
const RAINY = ['drizzle', 'rain', 'heavy', 'storm'];
const all = (code, R, model) => {
  const rs = decide(R, model), sky = skyNow(code, rs);
  return {rs, sky, says: message({rs, kind: sky.kind, isDay: 1, temp: 15, later: null})};
};

test('המקרה מ־16.12: קוד "גשם קל", מכ"ם נקי, מודל 0.1', () => {
  const {rs, sky, says} = all(61, radar(), [0.1, 0.1, 0.1]);
  assert.deepEqual(sky, {kind: 'cloudy', text: 'מעונן, ייתכן טפטוף'});
  assert.equal(rs.verdict, 'ייתכן טפטוף בחצי השעה הקרובה');
  assert.equal(rs.rows[0].label, 'ייתכן טפטוף');
  assert.doesNotMatch(says, /מטריה/);
});

test('מכ"ם נקי, מודל מ־0.2: "ייתכן גשם קל" ומטריה', () => {
  for (const mm of [0.2, 0.4]){
    const {sky, says} = all(61, radar(), [mm, mm, mm]);
    assert.deepEqual(sky, {kind: 'cloudy', text: 'מעונן, ייתכן גשם קל'});
    assert.match(says, /מטריה/);
  }
});

test('מכ"ם רואה גשם: אנימציית גשם גם כשהקוד בהיר', () => {
  assert.deepEqual(all(0, radar(1), [0, 0, 0]).sky, {kind: 'rain', text: 'גשם קל'});
});

test('המודל 0.5 ומעלה והמכ"ם יבש: "כנראה"', () => {
  assert.deepEqual(all(61, radar(), [1, 1, 1]).sky, {kind: 'rain', text: 'כנראה גשם קל'});
});

test('בלי מכ"ם: לפי המודל, עם ציון שזו תחזית', () => {
  assert.equal(all(61, null, [1, 1, 1]).sky.text, 'גשם קל (לפי התחזית)');
});

test('קוד גשם אבל הכול יבש: "מעונן"', () => {
  assert.deepEqual(all(61, radar(), [0, 0, 0]).sky, {kind: 'cloudy', text: 'מעונן'});
});

test('גשם במכ"ם קרוב והמודל יבש: "ייתכן", וויצמן לא אומר "יורד עכשיו"', () => {
  const tl = Array.from({length: 31}, (_, m) => m >= 12 ? 1 : 0);
  const {sky, says} = all(3, radar(0, tl, 23), [0, 0, 0]);
  assert.deepEqual(sky, {kind: 'cloudy', text: 'מעונן, ייתכן טפטוף'});
  assert.doesNotMatch(says, /יורד עכשיו/);
});

test('אנימציית גשם אם ורק אם הכרטיס אומר שיורד, בכל הצירופים', () => {
  for (const code of [0, 1, 2, 3, 45, 51, 61, 63, 65, 80, 82, 95])
    for (const now of [null, 0, 0.3, 1, 5, 30])
      for (const mm of [null, 0, 0.1, 0.2, 0.49, 0.5, 3]){
        const {rs, sky, says} = all(code, now == null ? null : radar(now), [mm, mm, mm]);
        const wet = rs.nowRate >= WET, at = `${code}/${now}/${mm}`;
        assert.equal(RAINY.includes(sky.kind), wet, at);
        assert.equal(/יורד עכשיו|^בחוץ גשם/.test(says), wet, at);
        if (rs.verdict.startsWith('לא צפוי')) assert.doesNotMatch(sky.text + says, /ייתכן|מטריה|טיפות/, at);
      }
});

test('ויצמן והכרטיס אומרים אותו זמן', () => {
  for (let start = 1; start <= 30; start++) for (const speed of [5, 16, 23, 60]) for (const mm of [0, .1, .3]){
    const tl = Array.from({length: 31}, (_, m) => m >= start ? 1 : 0), R = radar(0, tl, speed);
    R.out[0] = {L: 10, rate: 0, frac: 0}; R.out[1].frac = 0.2;   // כמו במקרה מ־16.12: שורת 10 הדקות עוד יבשה
    const {rs, says} = all(3, R, [mm, mm, mm]), said = says.match(/בעוד (כ־\d+ דקות|כדקה)/)?.[0];
    if (said) assert.ok((rs.verdict + rs.sub).includes(said), `${start}/${speed}/${mm}: ${says} | ${rs.verdict} | ${rs.sub}`);
  }
});

test('יום ולילה ברחובות', () => {
  const day = iso => isDaylight(31.89, 34.81, Date.parse(iso));
  assert.deepEqual(['2026-12-16T06:15+02:00', '2026-12-16T06:50+02:00', '2026-12-16T12:00+02:00', '2026-12-16T16:20+02:00', '2026-12-16T16:55+02:00', '2026-12-16T23:00+02:00'].map(day), [false, true, true, true, false, false]);
  assert.deepEqual(['2026-06-21T05:15+03:00', '2026-06-21T05:50+03:00', '2026-06-21T19:35+03:00', '2026-06-21T20:05+03:00'].map(day), [false, true, true, false]);
});

test('בלי תחזית מודל: ויצמן לא מכריז על יום מושלם', () => {
  const rs = decide(radar(), [null, null, null]);
  assert.match(message({rs, kind: 'cloudy', isDay: true, temp: null, later: null}), /לפי המכ"ם/);
});

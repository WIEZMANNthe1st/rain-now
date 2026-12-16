// בדיקות לקריאת תחזית המודל. הרצה: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {modelRate} from '../js/api.js';

const MIN = 60_000, times = [0, 15, 30, 45].map(m => m * MIN), mm = [0, 0.1, 0.5, 0];

test('ערך של 15 דקות שייך לרבע השעה שלפני השעה הרשומה בו', () => {
  assert.equal(modelRate(times, mm, 0), 0.4);          // 0–15 ← הערך של 15
  assert.equal(modelRate(times, mm, 14 * MIN), 0.4);
  assert.equal(modelRate(times, mm, 15 * MIN), 2);     // 15–30 ← הערך של 30
  assert.equal(modelRate(times, mm, 40 * MIN), 0);
});

test('מחוץ לטווח: null', () => {
  assert.equal(modelRate(times, mm, 45 * MIN), null);
  assert.equal(modelRate(times, mm, -20 * MIN), null);
});

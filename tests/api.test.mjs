// חיפוש יישוב וטעינת המקורות. הרצה: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {geocode} from '../js/api.js';
import {within} from '../js/net.js';

test('חיפוש יישוב: שני השירותים לא ענו = שגיאה, ענו בלי תוצאה = רשימה ריקה', async () => {
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error('offline'); };
    await assert.rejects(geocode('רחובות'));
    globalThis.fetch = async url => url.includes('nominatim') ? Promise.reject(new Error('offline')) : Response.json({});
    assert.deepEqual(await geocode('אבגדה'), []);
  } finally { globalThis.fetch = real; }
});

test('שירות שלא עונה נחשב לתקלה אחרי זמן קצוב', async () => {
  await assert.rejects(within(20, new Promise(() => {})), /timeout/);
  assert.equal(await within(1000, Promise.resolve(5)), 5);
  await assert.rejects(within(1000, Promise.reject(new Error('x'))), /x/);
});

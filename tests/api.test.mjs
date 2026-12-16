// חיפוש יישוב וטעינת המקורות. הרצה: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {geocode} from '../js/api.js';

test('חיפוש יישוב: שני השירותים לא ענו = שגיאה, ענו בלי תוצאה = רשימה ריקה', async () => {
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error('offline'); };
    await assert.rejects(geocode('רחובות'));
    globalThis.fetch = async url => url.includes('nominatim') ? Promise.reject(new Error('offline')) : Response.json({});
    assert.deepEqual(await geocode('אבגדה'), []);
  } finally { globalThis.fetch = real; }
});

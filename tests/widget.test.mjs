// הווידג'ט והאתר מגיעים לאותה תחזית מאותם נתונים. הרצה: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {decode, bytes} from '../widget/png.js';
import {load, view} from '../widget/core.js';
import {growth} from '../widget/headline.js';
import {project, movement, toGrid, tiles} from '../js/radar.js';
import {fetchWeather} from '../js/api.js';
import {leadsAt} from '../js/model.js';
import {decide} from '../js/nowcast.js';
import {skyNow} from '../js/sky.js';
import {PALETTE} from '../js/config.js';

const N = 256;
// PNG RGBA עם כל חמשת המסננים לסירוגין
function encode(px, level = 9){
  const raw = Buffer.alloc((N * 4 + 1) * N), row = N * 4, at = (x, y) => x < 0 || y < 0 ? 0 : px[y * row + x];
  for (let y = 0; y < N; y++){
    const f = y % 5; raw[y * (row + 1)] = f;
    for (let x = 0; x < row; x++){
      const a = at(x - 4, y), u = at(x, y - 1), c = x < 4 ? 0 : at(x - 4, y - 1), p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
      raw[y * (row + 1) + 1 + x] = at(x, y) - [0, a, u, a + u >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
    }
  }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 6;
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, {level})), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}
// כתמי גשם שמרכזם זז מזרחה. cx: מרכז הכתם
function rain(cx, peak = 32){
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++){
    const dbz = Math.round(peak - Math.hypot(x - cx, y - 126) * 0.9 + 3 * Math.sin(x / 5) * Math.cos(y / 7));
    const c = PALETTE.find(p => p[0] === dbz); if (c) px.set(c.slice(1), (y * N + x) * 4);
  }
  return px;
}

test('פענוח PNG זהה למקור, בכל רמות הדחיסה', () => {
  for (const level of [0, 1, 9]) assert.deepEqual(decode(bytes(encode(rain(120), level))).data, rain(120));
});

test('אותה תחזית בווידג\'ט ובאתר, גם ברגעים הבאים', async () => {
  const now = Date.now(), t0 = Math.floor(now / 1000) - 240, real = globalThis.fetch;
  const hour = Math.floor(now / 3600e3) * 3600, q = Math.floor(now / 900e3) * 900, iso = s => new Date((s + 7200) * 1000).toISOString().slice(0, 16);
  for (const [cx, mm, code] of [[60, 0, 3], [95, .05, 61], [110, .1, 61], [128, .3, 63], [400, .03, 61], [400, 0, 0], [400, .2, 3]]){
    const px = [rain(cx - 12), rain(cx - 6), rain(cx)];
    globalThis.fetch = async url => {
      if (url.includes('weather-maps')) return Response.json({host: 'https://t', radar: {past: [0, 1, 2].map(i => ({time: t0 - (2 - i) * 600, path: '/r' + i}))}});
      if (url.includes('wsrv')) return new Response(url.includes('coverage') ? encode(new Uint8Array(N * N * 4)) : encode(px[+url.match(/\/r(\d)/)[1]]));
      return Response.json({utc_offset_seconds: 7200, timezone: 'Asia/Jerusalem', current: {temperature_2m: 12, weather_code: code, is_day: 1},
        hourly: {time: Array.from({length: 168}, (_, i) => iso(hour + (i - 5) * 3600)), temperature_2m: Array(168).fill(12), precipitation_probability: Array(168).fill(30), precipitation: Array(168).fill(0), weather_code: Array(168).fill(code), is_day: Array(168).fill(1)},
        minutely_15: {time: Array.from({length: 13}, (_, i) => iso(q + (i - 1) * 900)), precipitation: Array(13).fill(mm)}});
    };
    try {
      const place = {lat: 31.89415, lon: 34.8095}, d = JSON.parse(JSON.stringify(await load(place, now))), W = await fetchWeather(place.lat, place.lon);
      assert.ok(JSON.stringify(d).length < 30_000);
      for (const step of [0, 1, 3, 6]){
        const at = now + step * 600e3, v = view(d, at);
        const grids = px.map(toGrid), rs = decide(project({last: grids.at(-1), mv: movement(grids), time: t0, lat: place.lat, now: at}), leadsAt(W.quarter, at));
        for (const k of ['verdict', 'sub', 'start', 'hint', 'dry']) assert.deepEqual(v.rs[k], rs[k], `${cx}/${mm}/${step}/${k}`);
        assert.deepEqual(v.rs.rows.map(r => r.label), rs.rows.map(r => r.label));
        assert.deepEqual(v.sky, skyNow(code, rs));
      }
    } finally { globalThis.fetch = real; }
  }
});

test('המארח של הווידג\'ט: הטעינה לא נשענת על clearTimeout', async () => {
  const {fetch: real, clearTimeout: clear} = globalThis;
  try {
    delete globalThis.clearTimeout;
    globalThis.fetch = async url => url.includes('open-meteo') ? Response.json({utc_offset_seconds: 0, current: {}, hourly: Object.fromEntries(['time', 'temperature_2m', 'precipitation_probability', 'precipitation', 'weather_code', 'is_day'].map(k => [k, k === 'time' ? ['2026-12-16T12:00'] : [0]])), minutely_15: {time: [], precipitation: []}}) : Promise.reject(new Error('x'));
    assert.ok((await load({lat: 32, lon: 35}, Date.now())).w);
  } finally { Object.assign(globalThis, {fetch: real, clearTimeout: clear}); }
});

test('הטלפון לא עדכן שעות: "לא מעודכן", לא "אין גשם"', () => {
  const at = Date.now(), n = 12, hours = 27, d = {at, lat: 31.9, lon: 34.8, R: null, w: {code: 61, day: 1, temp: 12, quarter: {t: Array.from({length: n}, (_, i) => at + i * 900e3), mm: Array(n).fill(1)},
    hourly: {t: Array.from({length: hours}, (_, i) => at + i * 3600e3), time: Array(hours).fill('2026-12-16T12:00'), temperature_2m: Array(hours).fill(12), precipitation_probability: Array(hours).fill(90), precipitation: Array(hours).fill(1), weather_code: Array(hours).fill(61), is_day: Array(hours).fill(1)}}};
  assert.equal(view(d, at + 3600e3).headline.title, 'גשם בינוני');
  for (const h of [3, 5, 23, 30]){ const v = view(d, at + h * 3600e3); assert.equal(v.headline.title, 'לא מעודכן'); assert.doesNotMatch(v.headline.when + v.says, /אין גשם|יבש/); }
  assert.equal(view(d, at + 5 * 3600e3).headline.when, 'עודכן לפני 5 שעות');
});

test('תמונת מכ"ם ישנה לא מוצגת כ"עכשיו"', () => {
  const now = Date.now(), maps = age => ({host: 'h', radar: {past: [{time: now / 1000 - age * 60, path: '/x'}]}});
  assert.ok(tiles(maps(15), 32, 35, now));
  assert.throws(() => tiles(maps(50), 32, 35, now));
  assert.throws(() => tiles({host: 'h', radar: {past: []}}, 32, 35, now));
});

test('הכיתוב בווידג\'ט הוא "צפוי להתגבר" של האתר: אותו זמן ואותה עוצמה', () => {
  let seed = 7, grows = 0; const r = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const rate = () => { const x = r(); return x < .3 ? 0 : x < .6 ? r() : x < .9 ? r() * 12 : r() * 60; };
  for (let i = 0; i < 5000; i++){
    let cur = rate(); const timeline = Array.from({length: 31}, () => r() < .1 ? cur = rate() : cur);
    const rs = decide({covered: true, now: timeline[0], nowFrac: 1, speed: 30, mv: {dx: 6, dy: 0}, timeline, out: [10, 20, 30].map(L => ({L, rate: timeline[L], frac: r()}))}, [0, r(), 0]);
    const site = rs.sub.match(/צפוי להתגבר ל(.+?) בעוד (?:כ־(\d+) דקות|כדקה)/), g = growth(rs);
    assert.equal(!!g, !!site);
    if (!site) continue;
    grows++;
    assert.equal(g.text, `${site[1].replace('גשם ', '')} בעוד ${site[2] ? site[2] + "\u00a0דק'" : 'דקה'}`);
  }
  assert.ok(grows > 100);
});

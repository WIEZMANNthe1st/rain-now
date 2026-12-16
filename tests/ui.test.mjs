// הווידג'ט מצייר את המדבקה הנכונה, בכל גודל ובלי לקרוס. המארח של אנדרואיד מוחלף במקליט פשוט. הרצה: npm test
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';
import {view} from '../widget/core.js';

const anything = new Proxy(function(){}, {get: (_, k) => k === Symbol.toPrimitive ? () => '' : k === 'toJSON' ? () => null : anything, apply: () => anything});
const node = name => (...a) => ({name, a});
const dir = new URL('../widget/ui/', import.meta.url), src = readdirSync(dir).sort().map(f => readFileSync(new URL(f, dir), 'utf8')).join('');
const host = {Core: {view}, Intl, Image: url => ({image: url})};
for (const n of ['Text', 'Row', 'Column', 'Box', 'Surface', 'Canvas', 'Icon', 'IconButton', 'CompositionLocalProvider', 'MaterialTheme', 'LazyColumn', 'TextClock', 'Spacer']) host[n] = node(n);
host.items = (list, _, f) => list.map(f);
for (const n of ['Modifier', 'ColorProvider', 'FontWeight', 'Alignment', 'Arrangement', 'TextOverflow', 'TextAlign', 'Stroke', 'StrokeCap', 'ContentScale', 'LayoutDirection', 'LocalLayoutDirection', 'RoundedCornerShape', 'CircleShape', 'Path', 'action', 'openUrl']) host[n] = anything;
vm.runInNewContext('"use strict"; var widget;' + src, vm.createContext(host));

const now = Date.UTC(2026, 11, 16, 10), H = 3600e3;
const data = ({code, day, mm = 0}) => ({at: now, R: null, w: {code, day, temp: 15, quarter: {t: Array.from({length: 12}, (_, i) => now + (i + 1) * 900e3), mm: Array(12).fill(mm / 4)},
  hourly: {t: Array.from({length: 27}, (_, i) => now + i * H), time: Array(27).fill('2026-12-16T12:00'), temperature_2m: Array(27).fill(15), precipitation_probability: Array(27).fill(5), precipitation: Array(27).fill(0), weather_code: Array(27).fill(code), is_day: Array(27).fill(day)}}});
const SIZES = [['small', 130, 160], ['small', 179, 204], ['small', 249, 200], ['wide', 374, 204], ['wide', 300, 120], ['tall', 179, 419], ['tall', 179, 600], ['large', 374, 419], ['large', 349, 574]];
const draw = (d, [size, width, height]) => JSON.stringify(host.widget.render({state: {d, unit: 'celsius'}, size, width, height, fontScale: 1, now, units: {temperature: 'celsius'}}));

for (const [name, d, image] of [
  ['יום בהיר: משקפי שמש', data({code: 0, day: 1}), 'widget-sun'],
  ['לילה בהיר: ירח', data({code: 0, day: 0}), 'widget-night'],
  ['מעונן: ויצמן לבד', data({code: 3, day: 1}), 'widget-dog'],
  ['גשם: ויצמן מתחת למטריה', data({code: 61, day: 1, mm: 1}), 'widget-dog'],
]) test(name, () => { for (const s of SIZES) assert.deepEqual(draw(d, s).match(/widget-(sun|night|dog)/g), [image], s.join()); });

test('בלי נתונים: הווידג\'ט מוצג', () => { for (const s of SIZES) assert.ok(draw(null, s)); });

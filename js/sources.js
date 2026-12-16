// טעינת שני מקורות הנתונים, המכ"ם ותחזית המודל. משותף לאתר ולווידג'ט: ההבדל היחיד ביניהם הוא איך קוראים את הפיקסלים של אריח
import {TILE as N} from './config.js?v=202612162328';
import {getJSON, within} from './net.js?v=202612162328';
import {fetchWeather} from './api.js?v=202612162328';
import {tiles, toGrid, movement} from './radar.js?v=202612162328';

const SOURCE_MS = 12_000;   // ההמתנה לכל מקור באתר
const CENTER = (N / 2 * N + N / 2) * 4;   // הפיקסל של הנקודה עצמה, באמצע האריח

// readTile(url) ← {data: בתים RGBA של האריח}. מחזיר {covered: false} כשאין כיסוי מכ"ם לנקודה,
// אחרת {covered: true, last, mv, time} לשימוש project, ו־tile: מה ש־readTile החזיר לתמונה האחרונה
async function loadRadar(lat, lon, readTile, options){
  const maps = await getJSON('https://api.rainviewer.com/public/weather-maps.json', options), t = tiles(maps, lat, lon, Date.now());
  const [coverage, ...frames] = await Promise.all([readTile(t.coverage).catch(() => null), ...t.frames.map(readTile)]);
  if (coverage?.data[CENTER + 3] > 0) return {covered: false};   // פיקסל אטום באריח הכיסוי = אין כיסוי
  const grids = frames.map(f => toGrid(f.data));
  return {covered: true, last: grids.at(-1), mv: movement(grids), time: t.time, tile: frames.at(-1)};
}

// {radar, W}: מה שלא הצליח להיטען הוא null. options: אפשרויות ה־fetch לרשימת תמונות המכ"ם
export async function loadSources({lat, lon}, readTile, options){
  const [radar, W] = (await Promise.allSettled([loadRadar(lat, lon, readTile, options), fetchWeather(lat, lon)].map(p => within(SOURCE_MS, p)))).map(r => r.status === 'fulfilled' ? r.value : null);
  return {radar, W};
}

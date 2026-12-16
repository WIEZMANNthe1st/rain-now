// המכ"ם באתר: הורדת האריחים, קריאת הפיקסלים דרך canvas, והתחזית לרגע זה
import {TILE as N} from './config.js?v=202612162050';
import {tiles, toGrid, movement, project} from './radar.js?v=202612162050';

function loadImg(url){
  return new Promise((ok, bad) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => ok(im);
    im.onerror = () => bad(new Error('img'));
    im.src = url;
  });
}

function pixels(im, w = N, h = N, x = 0, y = 0){
  const c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d'); ctx.drawImage(im, 0, 0, N, N);
  return ctx.getImageData(x, y, w, h).data;
}

export async function radarForecast(lat, lon){
  const maps = await (await fetch('https://api.rainviewer.com/public/weather-maps.json', {cache: 'no-store'})).json();
  const t = tiles(maps, lat, lon, Date.now());

  // האם יש כיסוי מכ"ם לנקודה (פיקסל אטום באמצע אריח הכיסוי = אין כיסוי)
  const cov = await loadImg(t.coverage).catch(() => null);
  if (cov){ try { if (pixels(cov, 1, 1, N/2, N/2)[3] > 0) return {covered: false}; } catch(e){} }

  const imgs = await Promise.all(t.frames.map(loadImg));
  const grids = imgs.map(im => toGrid(pixels(im)));
  return {...project({last: grids.at(-1), mv: movement(grids), time: t.time, lat, now: Date.now()}), img: imgs.at(-1)};
}

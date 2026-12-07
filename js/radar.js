// תחזית קצרה ממכ"ם: תמונות RainViewer האחרונות → תנועת הגשם → מה יגיע ליישוב בעוד 10/20/30 דקות
import {LEADS, TILE as N, ZOOM, PALETTE, mmPerHour, dirName} from './config.js?v=202612070804';

const RAIN_DBZ = 12;     // סף לזיהוי גשם בחישוב התנועה
const WET_DBZ = 10;      // סף ל"רטוב" בדגימה סביב נקודה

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

// תמונת מכ"ם ← רשת ערכי dBZ (0 = אין גשם)
function toGrid(im){
  const d = pixels(im), g = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++){
    const a = d[i*4 + 3];
    if (a < 16) continue;
    const r = d[i*4], gr = d[i*4 + 1], b = d[i*4 + 2];
    let best = Infinity, v = 0;
    for (const [dbz, pr, pg, pb, pa] of PALETTE){
      const e = (pr - r)**2 + (pg - gr)**2 + (pb - b)**2 + 2 * (pa - a)**2;   // השקיפות מבדילה בין חלש מאוד לקיצוני
      if (e < best){ best = e; v = dbz; }
    }
    g[i] = Math.max(0, v);
  }
  return g;
}

// ההזזה (בפיקסלים ל־10 דקות) שמתאימה הכי טוב בין שתי תמונות עוקבות. null אם אין מספיק גשם
export function motion(a, b){
  const W = 70, S = 14, c = N / 2;
  let rainy = 0;
  for (let y = c - W; y < c + W; y++) for (let x = c - W; x < c + W; x++) if (b[y*N + x] > RAIN_DBZ) rainy++;
  if (rainy < 40) return null;
  let best = Infinity, bx = 0, by = 0;
  for (let dy = -S; dy <= S; dy++) for (let dx = -S; dx <= S; dx++){
    let s = 0, n = 0;
    for (let y = c - W; y < c + W; y += 2) for (let x = c - W; x < c + W; x += 2){
      const vb = b[y*N + x], va = a[(y - dy)*N + (x - dx)];
      if (vb > RAIN_DBZ || va > RAIN_DBZ){ s += Math.abs(vb - va); n++; }
    }
    const score = n ? s / n + 0.15 * Math.hypot(dx, dy) : Infinity;  // העדפה קלה לתנועה קטנה
    if (score < best){ best = score; bx = dx; by = dy; }
  }
  return {dx: bx, dy: by};
}

// עוצמת הגשם (מ"מ/שעה) וחלק הפיקסלים הרטובים בעיגול סביב נקודה.
// העוצמה היא האחוזון ה־80: חזקה מהממוצע (שמחליש גשם שמכסה רק חלק מהעיגול), אבל לא נקודה בודדת
function sample(g, px, py, rad){
  const rates = []; let wet = 0;
  for (let y = Math.round(py - rad); y <= Math.round(py + rad); y++)
    for (let x = Math.round(px - rad); x <= Math.round(px + rad); x++){
      if (x < 0 || y < 0 || x >= N || y >= N || (x - px)**2 + (y - py)**2 > rad*rad) continue;
      const v = g[y*N + x];
      if (v >= WET_DBZ) wet++;
      rates.push(mmPerHour(v));
    }
  if (!rates.length) return {rate: 0, frac: 0};
  rates.sort((a, b) => a - b);
  return {rate: rates[Math.floor(rates.length * 0.8)], frac: wet / rates.length};
}

const average = (m1, m2) => m1 && m2 ? {dx: (m1.dx + m2.dx) / 2, dy: (m1.dy + m2.dy) / 2} : (m1 || m2 || {dx: 0, dy: 0});

export async function radarForecast(lat, lon){
  const maps = await (await fetch('https://api.rainviewer.com/public/weather-maps.json', {cache: 'no-store'})).json();
  const past = maps.radar.past.slice(-3);
  const ll = `${lat.toFixed(4)}/${lon.toFixed(4)}`;

  // האם יש כיסוי מכ"ם לנקודה (פיקסל אטום באמצע אריח הכיסוי = אין כיסוי)
  const cov = await loadImg(`${maps.host}/v2/coverage/0/${N}/${ZOOM}/${ll}/0/0_0.png`).catch(() => null);
  if (cov){ try { if (pixels(cov, 1, 1, N/2, N/2)[3] > 0) return {covered: false}; } catch(e){} }

  const imgs = await Promise.all(past.map(f => loadImg(`${maps.host}${f.path}/${N}/${ZOOM}/${ll}/2/0_0.png`)));
  const grids = imgs.map(toGrid), n = grids.length;
  const mv = average(n >= 2 ? motion(grids[n-2], grids[n-1]) : null, n >= 3 ? motion(grids[n-3], grids[n-2]) : null);
  const last = grids[n-1];
  const age = Math.max(0, (Date.now() / 1000 - past[n-1].time) / 60);   // גיל התמונה האחרונה בדקות
  const kmPx = 40075 * Math.cos(lat * Math.PI / 180) / (N * 2**ZOOM);
  const c = N / 2;

  // הגשם שיגיע ליישוב בעוד L דקות נמצא עכשיו "במעלה הזרם"
  // התמונה האחרונה בת age דקות, לכן גם "עכשיו" מוזז לפי תנועת הגשם
  const at = minutes => {
    const k = (age + minutes) / 10, px = c - mv.dx * k, py = c - mv.dy * k;
    return {px, py, ...sample(last, px, py, 2 + 1.2 * k)};   // רדיוס גדל עם אי־הוודאות
  };
  const out = LEADS.map(L => ({L, ...at(L)}));
  const here = at(0);

  // ציר זמן דקה־דקה לאורך המסלול, בעיגול קטן וקבוע (כ־1.5 ק"מ), כדי לזהות מתי בדיוק הגשם מתחיל או נפסק
  const timeline = Array.from({length: 31}, (_, m) => {
    const k = (age + m) / 10;
    return sample(last, c - mv.dx * k, c - mv.dy * k, 1.5).rate;
  });

  return {
    covered: true, out, age, mv, kmPx, img: imgs[n-1], timeline,
    now: here.rate, nowFrac: here.frac,
    speed: Math.hypot(mv.dx, mv.dy) * kmPx * 6     // קמ"ש
  };
}

// הכיוון שממנו מגיע הגשם (הפוך לכיוון התנועה; במסך y גדל דרומה)
export const compass = mv => dirName(Math.atan2(mv.dx, -mv.dy) * 180 / Math.PI + 180);

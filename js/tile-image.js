// קריאת הפיקסלים של אריח מכ"ם בדפדפן, דרך canvas. (בווידג'ט: widget/core.js)
import {TILE as N} from './config.js?v=202612162328';

// {data: בתים RGBA, img: התמונה עצמה, לציור המפה}
export async function readTile(url){
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise((ok, fail) => { img.onload = ok; img.onerror = () => fail(new Error('tile')); img.src = url; });
  const c = document.createElement('canvas'); c.width = c.height = N;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, N, N);
  return {data: ctx.getImageData(0, 0, N, N).data, img};
}

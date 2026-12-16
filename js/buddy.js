// ויצמן בעמוד: המדבקה ובועת הדיבור (הטקסט עצמו: says.js)
import {message, rainLater} from './says.js?v=202612162252';
import {$} from './dom.js?v=202612162252';

const STICKER = {
  rain: 'assets/weitzman-rain.webp',
  sun: 'assets/weitzman-sun.webp',
  night: 'assets/weitzman-night.webp'
};

function sticker({rs, kind, isDay}){
  if (!rs.dry || kind === 'snow' || kind === 'cloudy' || kind === 'fog') return 'rain';
  return isDay ? 'sun' : 'night';
}

// W: תחזית Open-Meteo (או null), rs: תוצאת renderRain, sky: תוצאת skyNow
export function buddy(W, rs, sky, isDay){
  const ctx = {rs, kind: sky.kind, isDay, temp: W ? W.current.temperature_2m : null, later: rainLater(W)};
  const v = sticker(ctx), img = $('buddyImg');
  if (img.dataset.v !== v){
    img.src = STICKER[v];
    img.dataset.v = v;
    img.style.animation = 'none'; img.offsetWidth; img.style.animation = '';   // הפעלת אנימציית הקפיצה מחדש
  }
  $('bText').textContent = message(ctx);
}

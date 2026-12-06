// הסצנה בראש העמוד: השמיים, האפקטים והתאורה סביב תמונת הבית משתנים לפי מזג האוויר
import {wmo, WET} from './config.js?v=202612061510';
import {$} from './dom.js?v=202612061510';

// [יום, לילה] × שלושה צבעי שמיים מלמעלה למטה
const SKY = {
  clear:  [['#3f78cf','#a9c6e6','#f6dcc8'], ['#0e1b47','#1a2d63','#2c4583']],
  partly: [['#7d97c4','#c4cfe2','#f4d3c2'], ['#111e4a','#1f3268','#344a83']],
  cloudy: [['#8c97a8','#c2c9d1','#e7e3d9'], ['#1a2134','#2b3550','#424c66']],
  fog:    [['#b6bcc0','#d6d8d5','#ece9e1'], ['#2a3040','#3d4456','#565c6c']],
  drizzle:[['#7d8a9e','#b2bbc6','#dcdcd6'], ['#161d30','#283249','#3b4560']],
  rain:   [['#5a6a80','#8f9cab','#c4c8ca'], ['#121a2d','#222c45','#353f58']],
  heavy:  [['#465569','#738194','#a9afb5'], ['#0d1424','#1b2438','#2c354c']],
  storm:  [['#333a52','#565c74','#80828f'], ['#0b0f1e','#171d33','#272e45']],
  snow:   [['#9aabc0','#d0d9e3','#f2f1ec'], ['#1d2540','#33405e','#4e5a78']]
};
// כמה להחשיך את התמונה ביום
const DAY_SHADE = {drizzle: .1, rain: .2, heavy: .3, storm: .38, cloudy: .06, snow: .08};
const RAINY = ['drizzle', 'rain', 'heavy', 'storm'];
const DARK = ['rain', 'heavy', 'storm'];

// פיזור קבוע ("אקראי" עם זרע) של n נקודות בשטח הסצנה
function scatter(n, draw){
  let s = '', seed = 7;
  const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) s += draw(Math.round(r() * 440), Math.round(r() * 500));
  return s;
}

export function initScene(){
  $('flakes').innerHTML = scatter(50, (x, y) => `<circle cx="${x}" cy="${y}" r="2.2"/><circle cx="${x}" cy="${y + 500}" r="2.2"/>`);
}

export function scene(code, isDay, nowRate){
  let k = wmo(code)[0];
  // אם המכ"ם רואה גשם עכשיו, הוא גובר על המודל
  if (nowRate >= WET && !['drizzle','rain','heavy','storm','snow'].includes(k)) k = nowRate >= 10 ? 'heavy' : nowRate >= 0.5 ? 'rain' : 'drizzle';

  const sky = SKY[k][isDay ? 0 : 1];
  ['sk1', 'sk2', 'sk3'].forEach((id, i) => $(id).setAttribute('stop-color', sky[i]));
  document.querySelector('meta[name=theme-color]').content = sky[0];

  const cls = ['scene'];
  const open = k === 'clear' || k === 'partly';
  if (isDay && open) cls.push('sun');
  if (!isDay && open) cls.push('moon', 'stars');
  if (k === 'partly' || k === 'fog') cls.push('cl');
  if (['cloudy', ...RAINY, 'snow'].includes(k)) cls.push('cd');
  if (RAINY.includes(k)) cls.push('rainfx', 'wet');
  if (k === 'snow') cls.push('snowfx');
  if (k === 'fog') cls.push('fog');
  if (k === 'storm') cls.push('storm');
  if (!isDay || DARK.includes(k)) cls.push('lit');   // חלונות דולקים
  $('scene').setAttribute('class', cls.join(' '));

  const sh = $('shade');
  if (!isDay){ sh.setAttribute('fill', '#0a1540'); sh.setAttribute('fill-opacity', DARK.includes(k) ? .62 : .52); }
  else if (k === 'fog'){ sh.setAttribute('fill', '#F3EFE5'); sh.setAttribute('fill-opacity', .2); }
  else { sh.setAttribute('fill', '#1b2333'); sh.setAttribute('fill-opacity', DAY_SHADE[k] || 0); }

  const count = k === 'drizzle' ? 35 : k === 'rain' ? 90 : 160, len = k === 'drizzle' ? 7 : 14;
  $('drops').innerHTML = scatter(count, (x, y) =>
    `<line x1="${x}" y1="${y}" x2="${x-3}" y2="${y+len}"/><line x1="${x}" y1="${y+500}" x2="${x-3}" y2="${y+500+len}"/>`);
  document.querySelector('.s-rain').classList.toggle('heavy', k === 'heavy' || k === 'storm');
}

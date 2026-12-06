// קבועים משותפים: טווחי התחזית, סולם העוצמות וקודי מזג האוויר

export const LEADS = [10, 20, 30];               // דקות קדימה
export const REFRESH_MS = 5 * 60_000;
export const STORAGE_KEY = 'rain-last';

// אריחי המכ"ם של RainViewer: גודל אריח ורמת זום (7 היא המקסימום בשירות החינמי)
export const TILE = 256;
export const ZOOM = 7;

// סולם Universal Blue של RainViewer, ערכים משוערים: dBZ ← צבע
export const PALETTE = [[10,'88ddee'],[15,'44bbdd'],[20,'0099cc'],[25,'0077aa'],[30,'005588'],[35,'ffee00'],[40,'ffaa00'],[45,'ff7700'],[50,'ff4400'],[55,'ee0000'],[60,'990000'],[65,'ffaaff'],[70,'ff77ff']]
  .map(([dbz, hex]) => [dbz, parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4), 16)]);

// עוצמת גשם במ"מ לשעה מתוך dBZ (מרשל־פאלמר)
export const mmPerHour = dbz => dbz < 8 ? 0 : Math.pow(Math.pow(10, dbz / 10) / 200, 1 / 1.6);

// [גבול עליון במ"מ/שעה, שם, צבע]
export const LEVELS = [
  [0.1, 'אין גשם', '#E2DBCB'],
  [0.5, 'טפטוף', '#A0C2BE'],
  [2.5, 'גשם קל', '#6f9be0'],
  [10, 'גשם בינוני', '#1F4CA5'],
  [50, 'גשם חזק', '#EB7332'],
  [1e9, 'גשם עז מאוד', '#b3261e']
];
export const level = rate => LEVELS.find(l => rate < l[0]);
export const WET = 0.1;  // מ"מ/שעה: מכאן זה נחשב גשם

// קוד WMO ← [סוג, תיאור בעברית]
export function wmo(c){
  if (c === 0) return ['clear', 'בהיר'];
  if (c === 1) return ['partly', 'בהיר ברובו'];
  if (c === 2) return ['partly', 'מעונן חלקית'];
  if (c === 3) return ['cloudy', 'מעונן'];
  if (c <= 48) return ['fog', 'ערפל'];
  if (c <= 57) return ['drizzle', 'טפטוף'];
  if (c === 61) return ['rain', 'גשם קל'];
  if (c === 63) return ['rain', 'גשם'];
  if (c === 65) return ['heavy', 'גשם חזק'];
  if (c <= 67) return ['rain', 'גשם קופא'];
  if (c <= 77) return ['snow', 'שלג'];
  if (c === 80) return ['rain', 'ממטרים קלים'];
  if (c === 81) return ['rain', 'ממטרים'];
  if (c === 82) return ['heavy', 'ממטרים חזקים'];
  if (c <= 86) return ['snow', 'שלג'];
  if (c === 95) return ['storm', 'סופת רעמים'];
  return ['storm', 'סופת רעמים וברד'];
}

export const WET_KINDS = ['drizzle', 'rain', 'heavy', 'storm', 'snow'];

// מזהה האייקון (symbol ב־index.html) לפי קוד ויום/לילה
export function icon(code, isDay){
  const k = wmo(code)[0];
  return '#i-' + (k === 'clear' || k === 'partly' ? `${k}-${isDay ? 'd' : 'n'}` : k);
}

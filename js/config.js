// קבועים משותפים: טווחי התחזית, סולם העוצמות וקודי מזג האוויר

export const LEADS = [10, 20, 30];               // דקות קדימה
export const REFRESH_MS = 5 * 60_000;
export const STORAGE_KEY = 'rain-last';

// אריחי המכ"ם של RainViewer: גודל אריח ורמת זום (7 היא המקסימום בשירות החינמי)
export const TILE = 256;
export const ZOOM = 7;

// טבלת הצבעים הרשמית של RainViewer, סולם Universal Blue (מספר 2): dBZ ← RGBA
// מקור: https://www.rainviewer.com/files/rainviewer_api_colors_table.csv
// שימו לב: בז' שקוף־למחצה = גשם חלש מאוד, לבן אטום = קיצוני. ההבדל ביניהם הוא בשקיפות
export const PALETTE = [
  [-10,'63615914'],[-9,'66635a19'],[-8,'69665c1e'],[-7,'6c685d24'],[-6,'6f6b5f29'],[-5,'726e612e'],[-4,'75706234'],[-3,'78736439'],[-2,'7c75653e'],[-1,'7f786744'],
  [0,'827b6949'],[1,'857d6a4e'],[2,'88806c54'],[3,'8b826d59'],[4,'8e856f5e'],[5,'92887164'],[6,'9e93756e'],[7,'aa9e7978'],[8,'b6a97e82'],[9,'c2b4828c'],
  [10,'cec08796'],[11,'d2c48ba0'],[12,'d6c88faa'],[13,'dacc93b4'],[14,'ded097be'],[15,'88ddeeff'],[16,'6cd1ebff'],[17,'51c5e8ff'],[18,'36bae5ff'],[19,'1baee2ff'],
  [20,'00a3e0ff'],[21,'009ad5ff'],[22,'0091caff'],[23,'0088bfff'],[24,'007fb4ff'],[25,'0077aaff'],[26,'0070a3ff'],[27,'00699cff'],[28,'006295ff'],[29,'005b8eff'],
  [30,'005588ff'],[31,'005180ff'],[32,'004e78ff'],[33,'004a70ff'],[34,'004768ff'],[35,'ffee00ff'],[36,'ffe000ff'],[37,'ffd200ff'],[38,'ffc500ff'],[39,'ffb700ff'],
  [40,'ffaa00ff'],[41,'ff9f00ff'],[42,'ff9500ff'],[43,'ff8b00ff'],[44,'ff8100ff'],[45,'ff4400ff'],[46,'f23600ff'],[47,'e62800ff'],[48,'d91b00ff'],[49,'cd0d00ff'],
  [50,'c10000ff'],[51,'a80000ff'],[52,'8f0000ff'],[53,'760000ff'],[54,'5d0000ff'],[55,'ffaaffff'],[56,'ff9fffff'],[57,'ff95ffff'],[58,'ff8bffff'],[59,'ff81ffff'],
  [60,'ff77ffff'],[61,'ff6cffff'],[62,'ff62ffff'],[63,'ff58ffff'],[64,'ff4effff'],[65,'ffffffff']
].map(([dbz, hex]) => [dbz, ...[0, 2, 4, 6].map(i => parseInt(hex.slice(i, i + 2), 16))]);

// עוצמת גשם במ"מ לשעה מתוך dBZ.
// עד 40 dBZ: מרשל־פאלמר (Z=200R^1.6, גשם רגיל). מעל: הנוסחה לגשם סוער (Z=300R^1.4), שנותנת ערכים גבוהים יותר
export const mmPerHour = dbz => {
  if (dbz < 8) return 0;
  const z = Math.pow(10, dbz / 10);
  return dbz < 40 ? Math.pow(z / 200, 1 / 1.6) : Math.pow(z / 300, 1 / 1.4);
};

// [גבול עליון במ"מ/שעה, שם, צבע]
export const LEVELS = [
  [0.1, 'אין גשם', '#E2DBCB'],
  [0.5, 'טפטוף', '#A0C2BE'],
  [1.5, 'גשם קל', '#6f9be0'],
  [8, 'גשם בינוני', '#1F4CA5'],
  [20, 'גשם חזק', '#EB7332'],
  [50, 'גשם חזק מאוד', '#c73b1d'],
  [1e9, 'גשם שוטף', '#7f1d12']
];
export const LIGHT = 2, STRONG = 4, VERY_STRONG = 5;        // מיקומים בסולם, לשימוש rank
export const level = rate => LEVELS.find(l => rate < l[0]);
export const rank = rate => LEVELS.indexOf(level(rate));   // מיקום בסולם: 0 = אין גשם
export const WET = 0.1;  // מ"מ/שעה: מכאן זה נחשב גשם
export const MOVING_KMH = 2;   // מתחת לזה אין לגשם תנועה ברורה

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

// סוג מזג האוויר לפי הקוד, אבל אם נמדד גשם (mm, מ"מ/שעה) והקוד לא מראה גשם – סוג הגשם לפי העוצמה.
// מגשם קל "rain", מגשם חזק "heavy"
export function kindWithRain(code, mm = 0){
  const k = wmo(code)[0];
  if (mm < WET || WET_KINDS.includes(k)) return k;
  return rank(mm) >= STRONG ? 'heavy' : rank(mm) >= LIGHT ? 'rain' : 'drizzle';
}

// שם כיוון לפי מעלות (0 = צפון, 90 = מזרח)
const DIRS = ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'];
const dirName = deg => DIRS[Math.round(((deg % 360) + 360) % 360 / 45) % 8];

// תנועת הגשם במסך (dx, dy; y גדל דרומה): לאן הוא הולך במעלות, ומאיפה הוא מגיע בשם
export const heading = mv => (Math.atan2(mv.dx, -mv.dy) * 180 / Math.PI + 360) % 360;
export const compass = mv => dirName(heading(mv) + 180);

// מזהה האייקון (symbol ב־index.html) לפי קוד ויום/לילה
// mm (רשות): עוצמת גשם במ"מ/שעה. אם יורד גשם והקוד לא מראה זאת, האייקון מראה גשם
export const icon = (code, isDay, mm = 0) => iconOf(kindWithRain(code, mm), isDay);
export function iconOf(k, isDay){
  return '#i-' + (k === 'clear' || k === 'partly' ? `${k}-${isDay ? 'd' : 'n'}` : k);
}

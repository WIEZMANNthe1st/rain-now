// קריאת תחזית המודל (Open-Meteo): איזה ערך שייך לאיזה רגע. מודול טהור, בלי DOM ובלי רשת (ראו tests/model.test.mjs)
import {LEADS} from './config.js?v=202612162328';

// עוצמת הגשם לפי המודל (מ"מ/שעה) ברגע t, או null אם t מחוץ לטווח.
// ב־Open-Meteo כל ערך הוא סכום 15 הדקות ש*לפני* השעה הרשומה בו, לכן לרגע t שייך הערך הראשון שזמנו אחרי t
export function modelRate(times, mm, t){
  const i = times.findIndex(x => x > t);
  return i < 0 || times[i] - t > 15 * 60_000 ? null : (mm[i] || 0) * 4;  // מ"מ ל־15 דק' ← מ"מ לשעה
}

// עוצמת המודל לכל אחד מ־LEADS, מהרגע now. quarter: השדה quarter של fetchWeather, או כלום כשאין תחזית מודל (ואז הכול null)
export const leadsAt = (quarter, now) => LEADS.map(L => quarter ? modelRate(quarter.t, quarter.mm, now + L * 60_000) : null);

// גם בתחזית השעתית הגשם והסיכוי הם של השעה ש*לפני* השעה הרשומה. מזיזים כך שהערך במקום i הוא של השעה שמתחילה ב־time[i]
// (טמפרטורה וקוד מזג האוויר הם לרגע עצמו, ולא זזים). לשעה האחרונה אין נתון: null
export const fromHourStart = values => [...values.slice(1), null];

// אינדקס השעה הנוכחית בתחזית השעתית
export function currentHourIndex(hourly){
  const now = Date.now();
  const i = hourly.t.findIndex((t, k) => t <= now && (hourly.t[k + 1] ?? Infinity) > now);
  return i < 0 ? 0 : i;
}

// "HH:MM" מתוך זמן מקומי בפורמט ISO של Open-Meteo
export const hhmm = iso => iso.slice(11, 16);

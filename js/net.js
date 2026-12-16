// פנייה לשירות ברשת: תשובת שגיאה ושירות שלא עונה נחשבים שניהם לתקלה
export async function getJSON(url, opts){
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// שירות שלא עונה ולא מחזיר שגיאה נחשב לתקלה אחרי ms, כדי שלא נחכה לו בלי סוף.
// במארח של הווידג'ט אין clearTimeout, ושם יש ממילא הגבלה של 15 שניות לכל בקשה
export function within(ms, promise){
  if (typeof clearTimeout === 'undefined') return promise;
  let timer;
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('timeout')), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

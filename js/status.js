// השורה שמתחת לחיפוש: מה קורה עכשיו, קישור וכפתור רענון
import {$, esc, clockNow} from './dom.js?v=202612162328';

// link: {href, text}. onRefresh: מציג כפתור רענון
export function setStatus(text, {busy = false, link = null, onRefresh = null} = {}){
  $('status').innerHTML = (busy ? '<span class="spin"></span>' : '') + `<span>${esc(text)}`
    + (link ? ` · <a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(link.text)}</a>` : '') + '</span>'
    + (onRefresh ? '<button type="button" class="ghost" id="rf">רענון</button>' : '');
  if (onRefresh) $('rf').onclick = onRefresh;
}

const distance = m => m >= 1000 ? `${(m / 1000).toFixed(1)} ק"מ` : `${m} מ'`;

// אחרי עדכון מוצלח. כשהמקום נמצא לפי מיקום: גם הדיוק וקישור למפה
export function setUpdated(place, onRefresh){
  const accuracy = place.gps && place.acc ? ` · דיוק המיקום כ־${distance(place.acc)}` : '';
  const link = place.gps ? {href: `https://www.google.com/maps?q=${place.lat},${place.lon}`, text: 'איפה זה במפה?'} : null;
  setStatus(`עודכן ב־${clockNow()} · מתרענן כל 5 דקות${accuracy}`, {link, onRefresh});
}

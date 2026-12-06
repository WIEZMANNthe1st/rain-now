export const $ = id => document.getElementById(id);

const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);

// "HH:MM" מתוך זמן מקומי בפורמט ISO של Open-Meteo
export const hhmm = iso => iso.slice(11, 16);

export const clockNow = () => new Date().toLocaleTimeString('he-IL', {hour: '2-digit', minute: '2-digit'});

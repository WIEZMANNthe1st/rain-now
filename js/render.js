// ציור החלקים בעמוד: מצב נוכחי, גשם בחצי השעה, מפת מכ"ם, שעתי ויומי
import {LEADS, LEVELS, level, wmo, icon, WET, TILE} from './config.js?v=202612070804';
import {$, esc, hhmm} from './dom.js?v=202612070804';
import {compass} from './radar.js?v=202612070804';
import {currentHourIndex} from './api.js?v=202612070804';

const FONT = "'Noto Sans Hebrew Variable', Arial, sans-serif";
const nowrap = s => `<span style="white-space:nowrap">${s}</span>`;

export function renderLegend(){
  $('legend').innerHTML = LEVELS.slice(1).map(([, name, color]) => `<span><i style="background:${color}"></i>${name}</span>`).join('');
}

export function renderNow(place, W){
  const c = W.current, d = W.daily;
  $('place').innerHTML = `${esc(place.name)} <span>${esc(place.extra || '')}</span>`;
  $('temp').innerHTML = `${Math.round(c.temperature_2m)}<sup>°</sup>`;
  $('cond').textContent = wmo(c.weather_code)[1];
  $('chips').innerHTML = [
    ['מרגיש כמו', Math.round(c.apparent_temperature) + '°'],
    ['היום', `${Math.round(d.temperature_2m_min[0])}°–${Math.round(d.temperature_2m_max[0])}°`],
    ['לחות', c.relative_humidity_2m + '%'],
    ['רוח', Math.round(c.wind_speed_10m) + ' קמ"ש']
  ].map(([k, v]) => `<span class="chip">${k} <b class="num">${v}</b></span>`).join('');
}

// R: תוצאת radarForecast (או null), model: עוצמות המודל לכל LEADS.
// מחזיר את עוצמת הגשם עכשיו ואת הדקה הראשונה שבה צפוי גשם
export function renderRain(R, model){
  const radar = R && R.covered;
  // שורה לכל טווח: עכשיו, ואז 10/20/30 דקות
  const radarAt = [radar ? {rate: R.now, frac: R.nowFrac} : null, ...LEADS.map((L, i) => radar ? R.out[i] : null)];
  const modelAt = [model[0], ...model];
  const rows = [0, ...LEADS].map((L, i) => {
    const rr = radarAt[i]?.rate ?? null, mm = modelAt[i];
    let rate = rr ?? mm ?? 0, fromModel = false;
    // גשם חלש מעננים נמוכים חומק לפעמים מהמכ"ם. אם המכ"ם יבש והמודל צופה גשם של ממש, מאמינים למודל,
    // אבל לכל היותר "גשם קל": גשם חזק יותר היה נראה במכ"ם
    if (rr != null && rr < WET && mm >= MODEL_WET){ rate = Math.min(mm, 1.4); fromModel = true; }
    const lv = level(rate), notes = [];
    if (radar) notes.push(rr >= WET ? `מכ"ם: כ־${rr.toFixed(1)} מ"מ/שעה, ${Math.round(radarAt[i].frac * 100)}% מהסביבה רטובה` : 'מכ"ם: לא רואה גשם');
    if (mm != null) notes.push(`מודל: ${mm < WET ? 'יבש' : mm.toFixed(1) + ' מ"מ/שעה'}`);
    return {L, rate, lv, notes, fromModel};
  });
  const nowRate = rows[0].rate, nowFromModel = rows[0].fromModel;
  const first = rows.slice(1).find(r => r.rate >= WET);
  const t = radar && !nowFromModel ? timing(R.timeline, nowRate) : {};
  // "צפוי להיפסק" לפי המכ"ם, אלא אם המודל צופה גשם בהמשך (גשם שהמכ"ם לא רואה). אז זו לכל היותר הפוגה
  if (t.stop != null && rows.some(r => r.L >= t.stop && r.fromModel)) delete t.stop;

  // ההתחלה לפי ציר הדקות (אם יש מכ"ם), אחרת לפי השורות
  const startMin = t.start ?? (first ? first.L : null), startLv = t.start != null ? level(t.startRate)[1] : first?.lv[1];
  $('verdict').textContent = nowRate >= WET ? `${nowFromModel ? 'כנראה ' : ''}יורד עכשיו ${level(nowRate)[1]}`
    : startMin != null ? `${startLv} ${t.start != null ? 'מתחיל ' : ''}${inMinutes(startMin)}` : 'לא צפוי גשם בחצי השעה הקרובה';
  $('sub').textContent = radar
    ? (R.speed > 2 ? `הגשם בסביבה נע מכיוון ${compass(R.mv)} בכ־${Math.round(R.speed)} קמ"ש` : 'לפי המכ"ם ותחזית המודל')
    : (R && !R.covered ? 'אין כיסוי מכ"ם לנקודה, מוצגת תחזית מודל בלבד' : 'המכ"ם לא זמין כרגע, מוצגת תחזית מודל בלבד');
  if (nowFromModel) $('sub').textContent = 'המכ"ם לא רואה גשם מעליך, אבל המודל כן. גשם חלש מעננים נמוכים חומק לפעמים מהמכ"ם.';
  if (t.stop != null) $('sub').textContent = `צפוי להיפסק ${inMinutes(t.stop)}. ` + $('sub').textContent;

  const worst = Math.max(nowRate, ...rows.map(r => r.rate));
  $('rainCard').style.setProperty('--c', worst >= WET ? level(worst)[2] : 'var(--line)');
  $('strip').innerHTML = rows.map(r => `<i style="--c:${r.lv[2]}"></i>`).join('');
  $('rows').innerHTML = rows.map(r => `<div class="row" style="--c:${r.lv[2]}"><div class="l num">${r.L ? `בעוד ${r.L} דק'` : 'עכשיו'}</div><div class="t">${esc(r.lv[1])}</div><div class="m">${r.notes.map(esc).join('<br>')}</div></div>`).join('');
  $('radarBox').classList.toggle('hide', !radar);
  if (radar) drawRadar(R);
  return {nowRate, first: startMin, firstLv: startLv ?? null};
}

const MODEL_WET = 0.5;   // מ"מ/שעה: מכאן מאמינים למודל כשהמכ"ם יבש
const inMinutes = m => m <= 1 ? 'בעוד כדקה' : `בעוד כ־${m} דקות`;

// מתוך ציר הדקות: מתי מתחיל הגשם (אם עכשיו יבש) או מתי ייפסק (אם עכשיו יורד)
function timing(tl, nowRate){
  if (!tl) return {};
  if (nowRate < WET){
    const start = tl.findIndex((r, m) => m > 0 && r >= WET);
    if (start < 0) return {};
    return {start, startRate: Math.max(...tl.slice(start, start + 6))};   // העוצמה ב־5 הדקות הראשונות
  }
  // נפסק = לפחות 3 דקות יבשות ברצף
  const stop = tl.findIndex((r, m) => m > 0 && tl.slice(m, m + 3).length === 3 && tl.slice(m, m + 3).every(v => v < WET));
  return stop < 0 ? {} : {stop};
}

// מפת המכ"ם: 120 הק"מ סביב היישוב, טבעות מרחק ומסלול הגשם
function drawRadar(r){
  const cv = $('cv'), x = cv.getContext('2d'), S = cv.width;
  const V = Math.round(120 / r.kmPx), o = (TILE - V) / 2, f = S / V;
  const P = v => (v - o) * f;                              // אריח ← קנבס
  const C = v => Math.min(S - 24, Math.max(24, v));        // השארה בתוך המסגרת
  x.clearRect(0, 0, S, S); x.direction = 'rtl'; x.textAlign = 'center';

  x.imageSmoothingEnabled = true; x.filter = 'blur(3px)'; x.globalAlpha = .95;
  x.drawImage(r.img, o, o, V, V, 0, 0, S, S);
  x.globalAlpha = 1; x.filter = 'none';

  x.strokeStyle = 'rgba(69,51,36,.08)'; x.lineWidth = 1;
  x.beginPath(); x.moveTo(S/2, 0); x.lineTo(S/2, S); x.moveTo(0, S/2); x.lineTo(S, S/2); x.stroke();

  x.strokeStyle = 'rgba(69,51,36,.28)'; x.fillStyle = 'rgba(69,51,36,.7)'; x.font = `${Math.round(S/34)}px ${FONT}`;
  for (const km of [10, 20, 30]){
    const rr = km / r.kmPx * f;
    x.beginPath(); x.arc(S/2, S/2, rr, 0, 7); x.stroke();
    x.fillText(km + ' ק"מ', S/2 + 34, S/2 - rr - 6);
  }

  if (r.speed > 2){
    const end = r.out.at(-1);
    x.strokeStyle = '#EB7332'; x.lineWidth = 3; x.setLineDash([7, 7]);
    x.beginPath(); x.moveTo(S/2, S/2); x.lineTo(C(P(end.px)), C(P(end.py))); x.stroke(); x.setLineDash([]);
    x.font = `700 ${Math.round(S/30)}px ${FONT}`;
    const gap = Math.hypot(P(r.out[1].px) - P(r.out[0].px), P(r.out[1].py) - P(r.out[0].py));
    for (const q of r.out){
      const X = C(P(q.px)), Y = C(P(q.py));
      x.fillStyle = '#EB7332'; x.beginPath(); x.arc(X, Y, 8, 0, 7); x.fill();
      if (gap > 90 || q === end){ x.fillStyle = '#453324'; x.fillText(q.L + " דק'", X, Y - 16); }   // תוויות רק כשיש מקום
    }
  }

  x.fillStyle = '#1F4CA5'; x.strokeStyle = '#fff'; x.lineWidth = 4;
  x.beginPath(); x.arc(S/2, S/2, 9, 0, 7); x.fill(); x.stroke();
  $('radarTag').textContent = `מכ"ם, לפני ${Math.round(r.age)} דק'`;
  drawMotion(x, S, r);
}

// תנועת העננים לפי המכ"ם: חיצים עדינים על המפה ומצפן בפינה. הטקסט אומר מאיפה, החץ מראה לאן
function drawMotion(x, S, r){
  const moving = r.speed > 2;
  $('rainRow').classList.toggle('hide', !moving);
  if (!moving) return;
  const toward = Math.atan2(r.mv.dx, -r.mv.dy) * 180 / Math.PI;
  const ux = Math.sin(toward * Math.PI / 180), uy = -Math.cos(toward * Math.PI / 180);
  x.save();
  x.strokeStyle = 'rgba(235,115,50,.35)'; x.fillStyle = 'rgba(235,115,50,.35)'; x.lineWidth = 2.5; x.lineCap = 'round';
  const len = 26 + Math.min(r.speed, 60) * 0.4;
  for (const gx of [.2, .5, .8]) for (const gy of [.2, .5, .8]){
    if (gx === .5 && gy === .5) continue;   // לא על היישוב
    const cx = gx * S, cy = gy * S, x0 = cx - ux * len / 2, y0 = cy - uy * len / 2, x1 = cx + ux * len / 2, y1 = cy + uy * len / 2;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    x.beginPath(); x.moveTo(x1 + ux * 6, y1 + uy * 6);
    x.lineTo(x1 - uy * 6 - ux * 4, y1 + ux * 6 - uy * 4); x.lineTo(x1 + uy * 6 - ux * 4, y1 - ux * 6 - uy * 4); x.closePath(); x.fill();
  }
  x.restore();
  $('rainArrow').setAttribute('transform', `rotate(${(toward + 360) % 360})`);
  $('rainText').innerHTML = `<b>העננים נעים מכיוון ${esc(compass(r.mv))}</b>${Math.round(r.speed)} קמ"ש`;
}

// קו הטמפרטורה מעל כרטיסי השעות (הכרטיס הראשון מימין)
function tempCurve(temps){
  const STEP = 82, W = temps.length * STEP - 8, H = 78;
  const mn = Math.min(...temps), mx = Math.max(...temps), span = Math.max(1, mx - mn);
  const pts = temps.map((t, j) => [W - (j * STEP + 37), 26 + (mx - t) / span * 38]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let j = 1; j < pts.length; j++){
    const [x0, y0] = pts[j-1], [x1, y1] = pts[j], cx = (x0 + x1) / 2;
    d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`;
  }
  const area = `M${W} ${pts[0][1]} L${pts[0][0]} ${pts[0][1]} ${d.slice(d.indexOf(' C'))} L0 ${pts.at(-1)[1]} L0 ${H} L${W} ${H}Z`;
  const dots = pts.map(([px, py], j) =>
    `<circle cx="${px}" cy="${py}" r="${j ? 4 : 6}" fill="${j ? '#fff' : '#EB7332'}" stroke="#EB7332" stroke-width="3"/><text x="${px}" y="${py - 11}">${Math.round(temps[j])}°</text>`).join('');
  return `<svg class="curve" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EB7332" stop-opacity=".16"/><stop offset="1" stop-color="#EB7332" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#tg)"/><path class="ln" d="${d}"/>${dots}</svg>`;
}

// nowRate: עוצמת הגשם עכשיו לפי המכ"ם/המודל, לכרטיס "עכשיו"
export function renderHours(W, nowRate = 0){
  const h = W.hourly, i0 = currentHourIndex(h), end = Math.min(i0 + 25, h.t.length);
  const cards = [], temps = [];
  for (let i = i0; i < end; i++){
    const p = h.precipitation_probability[i] ?? 0, mm = h.precipitation[i] || 0, cur = i === i0;
    temps.push(h.temperature_2m[i]);
    // בכרטיס "עכשיו": מזג האוויר הנוכחי ועוצמת הגשם שנמדדה, לא תחזית השעה
    const ic = cur ? icon(W.current.weather_code, W.current.is_day, Math.max(nowRate, mm)) : icon(h.weather_code[i], h.is_day[i], mm);
    cards.push(`<div class="h${i === i0 ? ' cur' : ''}"><div class="hr num">${i === i0 ? 'עכשיו' : hhmm(h.time[i])}</div>
      <svg viewBox="0 0 48 48"><use href="${ic}"/></svg>
      <div class="pbar"><i style="height:${p}%"></i></div>
      <div class="pp num">${p}%</div><div class="mm num">${mm >= 0.1 ? mm.toFixed(1) + ' מ"מ' : ''}</div></div>`);
  }
  $('hours').innerHTML = `<div class="hin">${tempCurve(temps)}<div class="cards">${cards.join('')}</div></div>`;
  $('hours').scrollLeft = 0;
}

export function renderDays(W){
  const d = W.daily;
  const lo = Math.min(...d.temperature_2m_min), hi = Math.max(...d.temperature_2m_max), span = Math.max(1, hi - lo);
  $('days').innerHTML = d.time.map((t, i) => {
    const dt = new Date(t + 'T12:00:00');
    const name = i === 0 ? 'היום' : i === 1 ? 'מחר' : dt.toLocaleDateString('he-IL', {weekday: 'long'});
    const date = dt.toLocaleDateString('he-IL', {day: 'numeric', month: 'numeric'});
    const mn = d.temperature_2m_min[i], mx = d.temperature_2m_max[i];
    const p = d.precipitation_probability_max[i] ?? 0, sum = d.precipitation_sum[i] || 0;
    return `<div class="d"><div class="dn">${name}<small class="num">${date}</small></div>
      <svg viewBox="0 0 48 48"><use href="${icon(d.weather_code[i], 1)}"/></svg>
      <div class="range num"><span class="lo">${Math.round(mn)}°</span><div class="track"><i style="right:${(mn - lo) / span * 100}%;left:${(hi - mx) / span * 100}%"></i></div><span>${Math.round(mx)}°</span></div>
      <div class="info"><b class="num">${p}% גשם</b>${sum >= 0.1 ? ' · ' + nowrap(`${sum.toFixed(1)} מ"מ`) : ''} · ${esc(wmo(d.weather_code[i])[1])} · ${nowrap(`רוח עד ${Math.round(d.wind_speed_10m_max[i])} קמ"ש`)}</div></div>`;
  }).join('');
}

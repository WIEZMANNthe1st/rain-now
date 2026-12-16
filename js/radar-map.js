// מפת המכ"ם: 120 הק"מ סביב היישוב, טבעות מרחק, מסלול הגשם ותנועת העננים
import {TILE, MOVING_KMH, heading, compass} from './config.js?v=202612162104';
import {$, esc} from './dom.js?v=202612162104';

const FONT = "'Noto Sans Hebrew Variable', Arial, sans-serif";
const VIEW_KM = 120;
const C = {ink: '#453324', blue: '#1F4CA5', orange: '#EB7332', ring: 'rgba(69,51,36,.28)', ringText: 'rgba(69,51,36,.7)', cross: 'rgba(69,51,36,.08)', flow: 'rgba(235,115,50,.35)'};

// r: תוצאת project, עם img: תמונת המכ"ם האחרונה
export function drawRadar(r){
  const cv = $('cv'), x = cv.getContext('2d'), S = cv.width;
  const V = Math.round(VIEW_KM / r.kmPx), o = (TILE - V) / 2, f = S / V;
  const toCanvas = v => (v - o) * f;
  const inside = v => Math.min(S - 24, Math.max(24, v));   // השארה בתוך המסגרת
  const moving = r.speed > MOVING_KMH;

  x.clearRect(0, 0, S, S); x.direction = 'rtl'; x.textAlign = 'center';
  x.imageSmoothingEnabled = true; x.filter = 'blur(3px)'; x.globalAlpha = .95;
  x.drawImage(r.img, o, o, V, V, 0, 0, S, S);
  x.globalAlpha = 1; x.filter = 'none';

  // צלב וטבעות מרחק
  x.strokeStyle = C.cross; x.lineWidth = 1;
  x.beginPath(); x.moveTo(S/2, 0); x.lineTo(S/2, S); x.moveTo(0, S/2); x.lineTo(S, S/2); x.stroke();
  x.strokeStyle = C.ring; x.fillStyle = C.ringText; x.font = `${Math.round(S/34)}px ${FONT}`;
  for (const km of [10, 20, 30]){
    const rr = km / r.kmPx * f;
    x.beginPath(); x.arc(S/2, S/2, rr, 0, 7); x.stroke();
    x.fillText(km + ' ק"מ', S/2 + 34, S/2 - rr - 6);
  }

  if (moving){
    drawFlow(x, S, r);
    drawTrack(x, S, r.out.map(q => ({L: q.L, X: inside(toCanvas(q.px)), Y: inside(toCanvas(q.py))})));
  }

  // היישוב
  x.fillStyle = C.blue; x.strokeStyle = '#fff'; x.lineWidth = 4;
  x.beginPath(); x.arc(S/2, S/2, 9, 0, 7); x.fill(); x.stroke();

  $('radarTag').textContent = `מכ"ם, לפני ${Math.round(r.age)} דק'`;
  $('rainRow').classList.toggle('hide', !moving);
  if (moving){
    $('rainArrow').setAttribute('transform', `rotate(${heading(r.mv)})`);
    $('rainText').innerHTML = `<b>העננים נעים מכיוון ${esc(compass(r.mv))}</b>${Math.round(r.speed)} קמ"ש`;
  }
}

// המסלול המקווקו מהיישוב אל המקום שממנו יגיע הגשם בעוד 10/20/30 דקות
function drawTrack(x, S, pts){
  const end = pts.at(-1);
  x.strokeStyle = C.orange; x.lineWidth = 3; x.setLineDash([7, 7]);
  x.beginPath(); x.moveTo(S/2, S/2); x.lineTo(end.X, end.Y); x.stroke(); x.setLineDash([]);
  x.font = `700 ${Math.round(S/30)}px ${FONT}`;
  const roomy = Math.hypot(pts[1].X - pts[0].X, pts[1].Y - pts[0].Y) > 90;   // תוויות רק כשיש מקום
  for (const p of pts){
    x.fillStyle = C.orange; x.beginPath(); x.arc(p.X, p.Y, 8, 0, 7); x.fill();
    if (roomy || p === end){ x.fillStyle = C.ink; x.fillText(p.L + " דק'", p.X, p.Y - 16); }
  }
}

// חיצים עדינים בכיוון תנועת העננים
function drawFlow(x, S, r){
  const a = heading(r.mv) * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a);
  const len = 26 + Math.min(r.speed, 60) * 0.4;
  x.save();
  x.strokeStyle = x.fillStyle = C.flow; x.lineWidth = 2.5; x.lineCap = 'round';
  for (const gx of [.2, .5, .8]) for (const gy of [.2, .5, .8]){
    if (gx === .5 && gy === .5) continue;   // לא על היישוב
    const cx = gx * S, cy = gy * S, x1 = cx + ux * len / 2, y1 = cy + uy * len / 2;
    x.beginPath(); x.moveTo(cx - ux * len / 2, cy - uy * len / 2); x.lineTo(x1, y1); x.stroke();
    x.beginPath(); x.moveTo(x1 + ux * 6, y1 + uy * 6);
    x.lineTo(x1 - uy * 6 - ux * 4, y1 + ux * 6 - uy * 4); x.lineTo(x1 + uy * 6 - ux * 4, y1 - ux * 6 - uy * 4); x.closePath(); x.fill();
  }
  x.restore();
}

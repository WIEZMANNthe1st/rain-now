// פענוח PNG קטן (8 סיביות, RGBA או RGB), לווידג'ט: שם אין canvas, והאריח מגיע כטקסט base64
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function bytes(text){
  const s = text.slice(text.indexOf(',') + 1).replace(/[^A-Za-z0-9+/]/g, ''), out = new Uint8Array(s.length * 3 >> 2);
  let acc = 0, n = 0, o = 0;
  for (const ch of s){ acc = (acc << 6 | B64.indexOf(ch)) & 0xffffff; n += 6; if (n >= 8){ n -= 8; out[o++] = acc >> n & 255; } }
  return out;
}

const LEN = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258], LX = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
const DIST = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577], DX = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
const ORDER = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

function tree(lens){
  const count = new Uint16Array(16), at = new Uint16Array(16), symbol = [];
  for (const l of lens) if (l) count[l]++;
  for (let i = 1; i < 16; i++) at[i] = at[i - 1] + count[i - 1];
  lens.forEach((l, s) => { if (l) symbol[at[l]++] = s; });
  return {count, symbol};
}

// deflate, RFC 1951. size: אורך הפלט הידוע מראש
export function inflate(src, pos, size){
  const out = new Uint8Array(size); let o = 0, bit = 0, left = 0, last = 0;
  const take = n => { while (left < n){ if (pos >= src.length) throw new Error('png: short'); bit |= src[pos++] << left; left += 8; } const v = bit & (1 << n) - 1; bit >>>= n; left -= n; return v; };
  const read = t => { let code = 0, first = 0, i = 0; for (let l = 1; l < 16; l++){ code |= take(1); const c = t.count[l]; if (code - c < first) return t.symbol[i + code - first]; i += c; first = first + c << 1; code <<= 1; } throw new Error('png: code'); };
  while (!last){
    last = take(1); const kind = take(2);
    if (kind === 0){ bit = left = 0; const n = src[pos] | src[pos + 1] << 8; pos += 4; out.set(src.subarray(pos, pos + n), o); o += n; pos += n; continue; }
    let lit, dst;
    if (kind === 1){ lit = tree(Array.from({length: 288}, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); dst = tree(Array(30).fill(5)); }
    else {
      const nl = take(5) + 257, nd = take(5) + 1, nc = take(4) + 4, cl = Array(19).fill(0), lens = [];
      for (let i = 0; i < nc; i++) cl[ORDER[i]] = take(3);
      const ct = tree(cl);
      while (lens.length < nl + nd){
        const s = read(ct);
        if (s < 16) lens.push(s);
        else { const v = s === 16 ? lens.at(-1) : 0; for (let r = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7); r; r--) lens.push(v); }
      }
      lit = tree(lens.slice(0, nl)); dst = tree(lens.slice(nl));
    }
    for (let s; (s = read(lit)) !== 256;){
      if (s < 256){ out[o++] = s; continue; }
      const n = LEN[s - 257] + take(LX[s - 257]), d = read(dst), back = DIST[d] + take(DX[d]);
      for (let i = 0; i < n; i++, o++) out[o] = out[o - back];
    }
  }
  return out;
}

// מחזיר בתים RGBA
export function decode(b){
  const u32 = p => b[p] * 2**24 + (b[p + 1] << 16 | b[p + 2] << 8 | b[p + 3]);
  let p = 8, w = 0, h = 0, ch = 4; const idat = [];
  while (p < b.length){
    const n = u32(p), type = String.fromCharCode(...b.subarray(p + 4, p + 8)), q = p + 8;
    if (type === 'IHDR'){ w = u32(q); h = u32(q + 4); ch = {2: 3, 6: 4}[b[q + 9]]; if (b[q + 8] !== 8 || !ch || b[q + 12]) throw new Error('png: form'); }
    if (type === 'IDAT') idat.push(b.subarray(q, q + n));
    if (type === 'IEND') break;
    p = q + n + 4;
  }
  const z = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));
  idat.reduce((at, c) => (z.set(c, at), at + c.length), 0);
  const row = w * ch, raw = inflate(z, 2, (row + 1) * h), out = new Uint8Array(w * h * 4).fill(255);
  let up = new Uint8Array(row);
  for (let y = 0; y < h; y++){
    const f = raw[y * (row + 1)], cur = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let x = 0; x < row; x++){
      const a = x >= ch ? cur[x - ch] : 0, u = up[x], c = x >= ch ? up[x - ch] : 0;
      let v = 0;
      if (f === 1) v = a; else if (f === 2) v = u; else if (f === 3) v = a + u >> 1;
      else if (f === 4){ const pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c); v = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      cur[x] = cur[x] + v & 255;
    }
    for (let x = 0; x < w; x++) for (let k = 0; k < ch; k++) out[(y * w + x) * 4 + k] = cur[x * ch + k];
    up = cur;
  }
  return {w, h, data: out};
}

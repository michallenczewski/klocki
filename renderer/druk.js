// Druk: części modelu w pozycji do druku, ułożone na płytach 256 × 256 mm, oraz zapis 3MF i STL.
// Bez okna i bez three.js — działa też w node (sprawdziany). Wszystko tu jest w milimetrach.
// Zapis 3MF i STL z Majstra (MIT).
import { zipSync, strToU8 } from './vendor/fflate/index.js';
import { zWektoraNaWektor } from './macierze.js';

export const STOL = 256, MARGINES = 6, ODSTEP = 5, LDU = 0.4;
export const GESTOSC = 1.24;   // PLA, g/cm³

// siatka bryły (jednostki LDraw, układ części) → siatka w milimetrach, w pozycji do druku:
// „góra druku” wzdłuż +Z, spód na stole (z = 0), środek w punkcie (0, 0)
export function doDruku(siatka, gora) {
  const m = zWektoraNaWektor(gora, [0, 0, 1]), src = siatka.v, v = new Float32Array(src.length);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < src.length; i += 3) for (let k = 0; k < 3; k++) {
    const q = (m[k] * src[i] + m[4 + k] * src[i + 1] + m[8 + k] * src[i + 2]) * LDU;
    v[i + k] = q; if (q < min[k]) min[k] = q; if (q > max[k]) max[k] = q;
  }
  const dx = -(min[0] + max[0]) / 2, dy = -(min[1] + max[1]) / 2, dz = -min[2];
  for (let i = 0; i < v.length; i += 3) { v[i] += dx; v[i + 1] += dy; v[i + 2] += dz; }
  return { v, t: siatka.t, sx: max[0] - min[0], sy: max[1] - min[1], sz: max[2] - min[2] };
}

// szacunek masy wydruku: dwie ścianki 0,42 mm na całej powierzchni i 15% wypełnienia w środku
export function masa(objetosc, pole) {
  const sciany = Math.min(objetosc, pole * 0.84);
  return (sciany + 0.15 * (objetosc - sciany)) / 1000 * GESTOSC;
}

// Układa sztuki na płytach, rzędami (najgłębsze pierwsze). sztuki: [{ sx, sy, … }] → te same obiekty z { plyta, x, y, obrot,
// zaDuza }; x, y to środek sztuki względem środka płyty; obrot 0 albo 90 (stopnie wokół Z). Zwraca liczbę płyt.
export function uloz(sztuki) {
  const pole = STOL - 2 * MARGINES;
  for (const s of sztuki) {
    const lezy = s.sx >= s.sy;                                   // dłuższy bok wzdłuż X
    s.obrot = lezy ? 0 : 90; s.w = lezy ? s.sx : s.sy; s.h = lezy ? s.sy : s.sx;
    s.zaDuza = s.w > pole || s.h > pole || s.sz > STOL;
  }
  const kolej = [...sztuki].sort((a, b) => b.h - a.h || b.w - a.w);
  const plyty = [];   // każda: lista rzędów { y, h, x }
  for (const s of kolej) {
    if (s.zaDuza) { plyty.push({ rzedy: [], pelna: true }); s.plyta = plyty.length - 1; s.x = 0; s.y = 0; continue; }
    let ok = false;
    for (let p = 0; p < plyty.length && !ok; p++) {
      const pl = plyty[p]; if (pl.pelna) continue;
      for (const r of pl.rzedy) if (r.x + s.w <= pole + 1e-6 && s.h <= r.h + 1e-6) { ustaw(s, p, r); ok = true; break; }
      if (!ok) { const y = pl.rzedy.reduce((a, r) => a + r.h + ODSTEP, 0); if (y + s.h <= pole + 1e-6) { const r = { y, h: s.h, x: 0 }; pl.rzedy.push(r); ustaw(s, p, r); ok = true; } }
    }
    if (!ok) { const r = { y: 0, h: s.h, x: 0 }; plyty.push({ rzedy: [r] }); ustaw(s, plyty.length - 1, r); }
  }
  function ustaw(s, p, r) { s.plyta = p; s.x = -pole / 2 + r.x + s.w / 2; s.y = pole / 2 - r.y - s.h / 2; r.x += s.w + ODSTEP; }
  // całość każdej płyty na jej środku
  for (let p = 0; p < plyty.length; p++) {
    const l = sztuki.filter(s => s.plyta === p && !s.zaDuza); if (!l.length) continue;
    const x0 = Math.min(...l.map(s => s.x - s.w / 2)), x1 = Math.max(...l.map(s => s.x + s.w / 2)), y0 = Math.min(...l.map(s => s.y - s.h / 2)), y1 = Math.max(...l.map(s => s.y + s.h / 2));
    for (const s of l) { s.x -= (x0 + x1) / 2; s.y -= (y0 + y1) / 2; }
  }
  return plyty.length;
}

const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// położenie sztuki na płycie jako macierz (kolumnami): obrót wokół Z i przesunięcie
function polozenie(s, dx = 0, dy = 0) {
  const c = s.obrot === 90 ? 0 : 1, n = s.obrot === 90 ? 1 : 0;
  return [c, n, 0, 0, -n, c, 0, 0, 0, 0, 1, 0, s.x + dx, s.y + dy, 0, 1];
}

// 3MF jednej płyty: każda część raz, a jej sztuki jako położenia; początek układu w lewym przednim rogu płyty
export function mf3(czesci, plyta) {
  const obj = [], item = [];
  let id = 0;
  for (const c of czesci) {
    const szt = c.sztuki.filter(s => s.plyta === plyta); if (!szt.length) continue;
    id++;
    const w = [], t = [], v = c.druk.v, tr = c.druk.t;
    for (let k = 0; k < v.length; k += 3) w.push(`<vertex x="${+v[k].toFixed(5)}" y="${+v[k + 1].toFixed(5)}" z="${+v[k + 2].toFixed(5)}"/>`);
    for (let k = 0; k < tr.length; k += 3) t.push(`<triangle v1="${tr[k]}" v2="${tr[k + 1]}" v3="${tr[k + 2]}"/>`);
    obj.push(`<object id="${id}" type="model" name="${xml(c.nazwa)}"><mesh><vertices>${w.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`);
    for (const s of szt) { const m = polozenie(s, STOL / 2, STOL / 2);
      item.push(`<item objectid="${id}" transform="${[0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map(k => +m[k].toFixed(6)).join(' ')}"/>`); }
  }
  const e = s => strToU8('<?xml version="1.0" encoding="UTF-8"?>\n' + s);
  return zipSync({
    '[Content_Types].xml': e('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': e('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': e(`<model unit="millimeter" xml:lang="pl" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${obj.join('')}</resources><build>${item.join('')}</build></model>`),
  });
}

// binarny STL jednej części w pozycji do druku
export function stl(druk) {
  const v = druk.v, t = druk.t, n = t.length / 3, buf = new ArrayBuffer(84 + n * 50), d = new DataView(buf);
  new Uint8Array(buf).set(strToU8('Klocki'));
  let ile = 0;
  for (let i = 0; i < n; i++) {
    const T = [0, 1, 2].map(k => { const j = t[i * 3 + k] * 3; return [Math.fround(v[j]), Math.fround(v[j + 1]), Math.fround(v[j + 2])]; });
    const [A, B, C] = T, u = B.map((x, k) => x - A[k]), w = C.map((x, k) => x - A[k]);
    const N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...N);
    if (!L) continue;   // zerowe trójkąty po zaokrągleniu
    [...N.map(x => x / L), ...A, ...B, ...C].forEach((x, k) => d.setFloat32(84 + ile * 50 + k * 4, x, true)); ile++;
  }
  d.setUint32(80, ile, true);
  return new Uint8Array(buf, 0, 84 + ile * 50);
}
export { polozenie };

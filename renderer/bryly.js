// Prawdziwe bryły części: proste kształty przepisu złączone w jedną szczelną bryłę, z wyciętymi otworami Technic.
// Liczy Manifold (WASM, Apache 2.0). Ten plik nie zna okna ani three.js — działa w wątku (bryly-watek.js) i w node
// (sprawdziany). Jednostki LDraw (1 = 0,4 mm), układ części.
const M = 20, MM = 2.5;

// Wymiary otworów w milimetrach. Wartości domyślne są z pamięci plus zapas na druk — ostatecznie ustali je próbka.
export const DOPASOWANIE = { otwor: 4.9, kolnierz: 6.3, kolnierzGl: 0.8, krzyzDl: 4.95, krzyzGr: 1.95 };

const krz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const skal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// w: moduł Manifold po setup(); zwolnij: lista obiektów do skasowania na końcu
function prosta(w, b, zwolnij, idy) {
  const { Manifold } = w, z = x => { zwolnij.push(x); if (idy && zwolnij.pierwszy !== false) { idy.add(x.originalID()); zwolnij.pierwszy = false; } return x; };
  zwolnij.pierwszy = true;
  let s;
  if (b.ksztalt === 'prostopadloscian') s = z(Manifold.cube(b.rozmiar, true));
  else if (b.ksztalt === 'walec') {
    s = z(Manifold.cylinder(b.h, b.r, b.r, b.segmenty, true));
    if (b.os === 'y') s = z(s.rotate([90, 0, 0])); else if (b.os === 'x') s = z(s.rotate([0, 90, 0]));
  } else if (b.ksztalt === 'profil') {
    let p = b.punkty.map(q => [q[0], q[1]]), pole = 0;
    for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; pole += a[0] * c[1] - c[0] * a[1]; }
    if (pole < 0) p.reverse();
    s = z(Manifold.extrude([p], b.grubosc)); s = z(s.translate([0, 0, -b.grubosc / 2]));
    if (b.os === 'y') s = z(s.rotate([90, 0, 0]));                               // (a, b) → (x, z), grubość wzdłuż y
    else if (b.os === 'x') s = z(z(s.rotate([90, 0, 0])).rotate([0, 0, 90]));    // (a, b) → (y, z), grubość wzdłuż x
  } else throw new Error('nieznany kształt ' + b.ksztalt);
  return z(s.transform(b.macierz));
}

// Wycięcie jednego otworu. gora: kierunek „do góry” przy druku (w układzie części) — otwór leżący poziomo dostaje
// kształt kropli (spiczasty daszek), żeby drukował się bez podpór.
function wyciecie(w, zc, gora, d, zwolnij, idy) {
  const { Manifold } = w, z = x => { zwolnij.push(x); return x; };
  const n = zc.n, poziomo = Math.abs(skal(n, gora)) < 0.5;
  // układ otworu: Z wzdłuż osi, Y do góry druku (gdy otwór leży) albo wzdłuż jednej z osi części
  let u = poziomo ? gora : (Math.abs(n[2]) > 0.5 ? [1, 0, 0] : [0, 0, 1]);
  const t = krz(u, n), R = d.otwor * MM / 2, N = 32;
  const kolo = (r, kropla) => {
    const p = [];
    for (let i = 0; i < N; i++) {
      const a = 2 * Math.PI * i / N, deg = (a * 180 / Math.PI + 360) % 360;
      if (kropla && deg > 45 && deg < 135) { if (!p.kr) { p.push([0, r * Math.SQRT2]); p.kr = true; } continue; }
      p.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    return p;
  };
  const krzyz = () => { const a = d.krzyzDl * MM / 2, g = d.krzyzGr * MM / 2; return [[-a, -g], [-g, -g], [-g, -a], [g, -a], [g, -g], [a, -g], [a, g], [g, g], [g, a], [-g, a], [-g, g], [-a, g]]; };
  const slup = (pol, od, do_) => { const e = z(Manifold.extrude([pol], do_ - od)); idy.add(e.originalID()); return z(e.translate([0, 0, od])); };
  const czesci = [], profil = zc.typ === 'krzyzowy' ? krzyz() : kolo(R, poziomo);
  const Rk = d.kolnierz * MM / 2, gk = d.kolnierzGl * MM, LUZ2 = 1;   // powierzchnia leży LUZ/2 w głąb od płaszczyzny rastra
  if (zc.przelotowy) {
    const h = zc.dlugosc / 2;
    czesci.push(slup(profil, -h - 1, h + 1));
    if (zc.typ === 'okragly') { czesci.push(slup(kolo(Rk, poziomo), h - gk, h + 1)); czesci.push(slup(kolo(Rk, poziomo), -h - 1, -h + gk)); }
  } else {
    czesci.push(slup(profil, -M, 1));
    if (zc.typ === 'okragly') czesci.push(slup(kolo(Rk, poziomo), -LUZ2 - gk, 1));
  }
  const s = czesci.length > 1 ? z(Manifold.union(czesci)) : czesci[0];
  // kolumny: t (X), u (Y), n (Z), przesunięcie p
  return z(s.transform([t[0], t[1], t[2], 0, u[0], u[1], u[2], 0, n[0], n[1], n[2], 0, zc.p[0], zc.p[1], zc.p[2], 1]));
}

// siatka bryły; idy (gdy podane): numery brył-wycięć — ich ścianki trafiają osobno do „to” (wnętrza otworów)
function siatka(m, idy) {
  const g = m.getMesh(), n = g.numProp, v = new Float32Array(g.vertProperties.length / n * 3);
  for (let i = 0, k = 0; i < g.vertProperties.length; i += n) { v[k++] = g.vertProperties[i]; v[k++] = g.vertProperties[i + 1]; v[k++] = g.vertProperties[i + 2]; }
  if (!idy) return { v, t: new Uint32Array(g.triVerts) };
  const t = [], to = [];
  for (let r = 0; r < g.runOriginalID.length; r++) { const cel = idy.has(g.runOriginalID[r]) ? to : t; for (let i = g.runIndex[r]; i < g.runIndex[r + 1]; i++) cel.push(g.triVerts[i]); }
  return { v, t: new Uint32Array(t), to: new Uint32Array(to) };
}

// prymitywy: wynik katalog.bryla(); zaczepy: wynik katalog.zaczepy(); gora: kierunek do góry przy druku
// → { role: [{ rola, v, t }], calosc: { v, t }, objetosc (mm³), kawalki, blad }
export function zbuduj(w, prymitywy, zaczepy, gora = [0, 0, 1], dopasowanie = DOPASOWANIE) {
  const { Manifold } = w, zwolnij = [], z = x => { zwolnij.push(x); return x; };
  try {
    const wg = new Map(), ujemne = [], idy = new Set();
    for (const b of prymitywy) {
      const s = prosta(w, b, zwolnij, b.rola === 'otwor' ? idy : null);
      if (b.rola === 'otwor') ujemne.push(s); else { if (!wg.has(b.rola)) wg.set(b.rola, []); wg.get(b.rola).push(s); }
    }
    for (const zc of zaczepy) if (zc.typ === 'okragly' || zc.typ === 'krzyzowy') ujemne.push(wyciecie(w, zc, gora, dopasowanie, zwolnij, idy));
    const minus = ujemne.length ? z(Manifold.union(ujemne)) : null, role = [], pelne = [];
    for (const [rola, l] of wg) {
      let s = l.length > 1 ? z(Manifold.union(l)) : l[0];
      pelne.push(s);
      if (minus) s = z(s.subtract(minus));
      const x = siatka(s, idy);
      role.push({ rola, v: x.v, t: x.t });
      if (x.to.length) role.push({ rola: 'otwor', v: x.v.slice(), t: x.to });
    }
    let c = pelne.length > 1 ? z(Manifold.union(pelne)) : pelne[0];
    if (minus) c = z(c.subtract(minus));
    const kaw = c.decompose(); for (const k of kaw) zwolnij.push(k);
    return { role, calosc: siatka(c), objetosc: c.volume() / (MM * MM * MM), kawalki: kaw.length, blad: c.status() === 'NoError' ? null : String(c.status()) };
  } finally { for (const x of zwolnij) try { x.delete(); } catch (e) {} }
}

let _modul = null;
// moduł Manifold wczytany raz (w wątku albo w node)
export async function manifold() {
  if (!_modul) { const Module = (await import('./vendor/manifold/manifold.js')).default; const w = await Module(); w.setup(); _modul = w; }
  return _modul;
}

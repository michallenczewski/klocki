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
    s = z(Manifold.cylinder(b.h, b.r, b.r2 === undefined ? b.r : b.r2, b.segmenty, true));   // r przy początku osi, r2 przy końcu
    if (b.os === 'y') s = z(s.rotate([-90, 0, 0])); else if (b.os === 'x') s = z(s.rotate([0, 90, 0]));
  } else if (b.ksztalt === 'kula') {
    s = z(Manifold.sphere(b.r, b.segmenty));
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
  // gora = null: część nie jest do druku (klocek LEGO) — jej otwory są zawsze okrągłe
  const n = zc.n, poziomo = !!gora && Math.abs(skal(n, gora)) < 0.5;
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

// Siatka osi Technic (przekrój krzyża 4,8 × 1,8 mm) wzdłuż lokalnego Y, długość dl modułów — do dokładnych kolizji.
export function osSiatka(w, dl) {
  const A = 6, T = 2.25, L = dl * M, s = w.Manifold.extrude([[[-A, -T], [-T, -T], [-T, -A], [T, -A], [T, -T], [A, -T], [A, T], [T, T], [T, A], [-T, A], [-T, T], [-A, T]]], L).translate([0, 0, -L / 2]);
  const r = s.rotate([90, 0, 0]); try { const x = siatka(r); return { role: [], calosc: { v: x.v, t: x.t } }; } finally { s.delete(); r.delete(); }
}

// Wspólna objętość dwóch brył (mm³): A i B to { v, t } (siatka z zbuduj().calosc) i m — macierz 4 × 4 położenia.
// Służy do próby zębatek od Claude'a: zęby mają się mijać z zębami naszej zębatki w całym obrocie.
export function przeciecie(w, A, B) {
  const { Manifold, Mesh } = w, zw = [];
  try {
    const bryla = X => { const s = new Manifold(new Mesh({ numProp: 3, vertProperties: X.v, triVerts: X.t })); zw.push(s); const t = s.transform(X.m); zw.push(t); return t; };
    const c = bryla(A).intersect(bryla(B)); zw.push(c); return c.volume() / (MM * MM * MM);
  } finally { for (const x of zw) try { x.delete(); } catch (e) {} }
}

// prymitywy: wynik katalog.bryla(); zaczepy: wynik katalog.zaczepy(); gora: kierunek do góry przy druku
// → { role: [{ rola, v, t }], calosc: { v, t }, objetosc (mm³), kawalki, blad }
export function zbuduj(w, prymitywy, zaczepy, gora = [0, 0, 1], dopasowanie = DOPASOWANIE) {
  const { Manifold } = w, zwolnij = [], z = x => { zwolnij.push(x); return x; };
  try {
    const wg = new Map(), ujemne = [], idy = new Set();
    for (const b of prymitywy) {
      const s = prosta(w, b, zwolnij, null);   // wycięcia z przepisu (okna, wgłębienia) mają kolor części; ciemne są tylko otwory Technic
      if (b.rola === 'otwor') ujemne.push(s); else { if (!wg.has(b.rola)) wg.set(b.rola, []); wg.get(b.rola).push(s); }
    }
    for (const zc of zaczepy) if (zc.typ === 'okragly' || zc.typ === 'krzyzowy') ujemne.push(wyciecie(w, zc, gora, dopasowanie, zwolnij, idy));
    const minus = ujemne.length ? z(Manifold.union(ujemne)) : null, role = [], pelne = [];
    for (const [rola, l] of wg) {
      let s = l.length > 1 ? z(Manifold.union(l)) : l[0];
      // kolejna rola (np. felga po oponie) nie powtarza tego, co zajmują wcześniejsze — inaczej dwie ścianki leżą
      // w jednej płaszczyźnie i migoczą
      const wczesniej = pelne.length ? (pelne.length > 1 ? z(Manifold.union(pelne)) : pelne[0]) : null;
      pelne.push(s);
      if (wczesniej) s = z(s.subtract(wczesniej));
      if (minus) s = z(s.subtract(minus));
      if (s.isEmpty()) continue;
      const x = siatka(s, idy);
      role.push({ rola, v: x.v, t: x.t });
      if (x.to.length) role.push({ rola: 'otwor', v: x.v.slice(), t: x.to });
    }
    let c = pelne.length > 1 ? z(Manifold.union(pelne)) : pelne[0];
    if (minus) c = z(c.subtract(minus));
    const kaw = c.decompose(); for (const k of kaw) zwolnij.push(k);
    return { role, calosc: siatka(c), objetosc: c.volume() / (MM * MM * MM), pole: c.surfaceArea() / (MM * MM), kawalki: kaw.length, blad: c.status() === 'NoError' ? null : String(c.status()) };
  } finally { for (const x of zwolnij) try { x.delete(); } catch (e) {} }
}

// Drukowany łącznik (zapas zamiast kupionego): leży na stole wzdłuż osi X, góra druku to +Z.
// kolek: wałek Ø4,7 mm z kołnierzem i rozcięciami na końcach, spłaszczony od spodu; os: krzyż obrócony o 45° (drukuje się jak X).
export function lacznik(w, typ, par) {
  const { Manifold } = w, zwolnij = [], z = x => { zwolnij.push(x); return x; };
  try {
    let s;
    if (typ === 'os') {
      const L = par.dlugosc * M, a = 4.7 * MM / 2, g = 1.75 * MM / 2;
      const krzyz = [[-a, -g], [-g, -g], [-g, -a], [g, -a], [g, -g], [a, -g], [a, g], [g, g], [g, a], [-g, a], [-g, g], [-a, g]];
      s = z(z(z(z(Manifold.extrude([krzyz], L)).translate([0, 0, -L / 2])).rotate([0, 0, 45])).rotate([0, 90, 0]));
      const dol = -(a + g) / Math.SQRT2 + 0.6;   // ścięte czubki ramion dają płaskie stopki
      s = z(s.subtract(z(z(Manifold.cube([L + 4, 4 * a, 4 * a], true)).translate([0, 0, dol - 2 * a]))));
    } else {
      const r = 4.7 * MM / 2, L = 15.6 * MM, rk = 5.9 * MM / 2;
      s = z(z(Manifold.cylinder(L, r, r, 32, true)).rotate([0, 90, 0]));
      s = z(s.add(z(z(Manifold.cylinder(0.8 * MM, rk, rk, 32, true)).rotate([0, 90, 0]))));
      const ciecia = [z(z(Manifold.cube([L + 4, 4 * rk, 4 * rk], true)).translate([0, 0, -0.82 * r - 2 * rk]))];
      for (const k of [-1, 1]) ciecia.push(z(z(Manifold.cube([5 * MM, 0.9 * MM, 4 * rk], true)).translate([k * (L / 2 - 2.5 * MM + 0.5), 0, 0])));
      s = z(s.subtract(z(Manifold.union(ciecia))));
    }
    return { role: [], calosc: siatka(s), objetosc: s.volume() / (MM * MM * MM), pole: s.surfaceArea() / (MM * MM), kawalki: 1, blad: s.status() === 'NoError' ? null : String(s.status()) };
  } finally { for (const x of zwolnij) try { x.delete(); } catch (e) {} }
}

// Próbka Technic do pierwszego wydruku: listewka 11 × 1 × 2 moduły. Od ściętego rogu: siedem otworów pionowych
// (góra) i siedem poziomych (bok) o średnicach z PROBKA.otwory, potem cztery krzyże z PROBKA.krzyze.
export const PROBKA = { otwory: [4.8, 4.85, 4.9, 4.95, 5, 5.05, 5.1], krzyze: [[4.85, 1.85], [4.9, 1.9], [4.95, 1.95], [5, 2]] };
export function probka(w) {
  const { Manifold } = w, zwolnij = [], z = x => { zwolnij.push(x); return x; }, idy = new Set();
  try {
    const n = PROBKA.otwory.length + PROBKA.krzyze.length, L = n * M - 2, S = M - 2, H = 2 * M - 2;
    let s = z(z(Manifold.cube([L, S, H], true)).translate([0, 0, M]));
    const minus = [z(z(z(Manifold.cube([14, 14, 3 * M], true)).rotate([0, 0, 45])).translate([-L / 2, -S / 2, M]))];   // ścięty róg = początek
    const x = i => (i + 0.5) * M - n * M / 2, gora = [0, 0, 1];
    PROBKA.otwory.forEach((o, i) => {
      const d = { ...DOPASOWANIE, otwor: o, kolnierz: o + 1.4 };
      minus.push(wyciecie(w, { typ: 'okragly', p: [x(i), 0, 2 * M], n: [0, 0, 1], przelotowy: false, dlugosc: 0 }, gora, d, zwolnij, idy));
      minus.push(wyciecie(w, { typ: 'okragly', p: [x(i), 0, M / 2], n: [0, 1, 0], przelotowy: true, dlugosc: S }, gora, d, zwolnij, idy));
    });
    PROBKA.krzyze.forEach(([dl, gr], k) => {
      const d = { ...DOPASOWANIE, krzyzDl: dl, krzyzGr: gr };
      minus.push(wyciecie(w, { typ: 'krzyzowy', p: [x(PROBKA.otwory.length + k), 0, M], n: [0, 0, 1], przelotowy: true, dlugosc: H }, gora, d, zwolnij, idy));
    });
    s = z(s.subtract(z(Manifold.union(minus))));
    return { role: [], calosc: siatka(s), objetosc: s.volume() / (MM * MM * MM), pole: s.surfaceArea() / (MM * MM), kawalki: 1, blad: s.status() === 'NoError' ? null : String(s.status()) };
  } finally { for (const x of zwolnij) try { x.delete(); } catch (e) {} }
}

let _modul = null;
// moduł Manifold wczytany raz (w wątku albo w node)
export async function manifold() {
  if (!_modul) { const Module = (await import('./vendor/manifold/manifold.js')).default; const w = await Module(); w.setup(); _modul = w; }
  return _modul;
}

// Katalog: połączenia i części jako dane. Przepis na bryłę to dane z wyrażeniami na parametrach, nigdy kod —
// wyrażenia liczy własny, mały kalkulator (bez eval), więc przepis od Claude'a nie może niczego uruchomić.
// Jednostki LDraw: 1 = 0,4 mm, moduł M = 20. Osie: Z w górę. Szczegóły w ARCHITEKTURA.md.
import { JEDN, razy, przesun, obrot, OSIE } from './macierze.js';

/* ---------- kalkulator wyrażeń ---------- */
const FUN = Object.assign(Object.create(null), { min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs, sqrt: Math.sqrt,
  sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180) });
// granice, żeby przepis (np. od Claude'a) nie zawiesił programu
const MAX_POWTORZ = 256, MAX_ZAKRES = 200, MAX_SEGMENTY = 128;
function tokeny(s) {
  const t = [], re = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_]\w*)|'([^']*)'|(==|!=|<=|>=|&&|\|\||[-+*/%()?:,<>!]))/y;
  let m; re.lastIndex = 0;
  while (re.lastIndex < s.length) {
    if (/^\s*$/.test(s.slice(re.lastIndex))) break;
    const at = re.lastIndex; m = re.exec(s);
    if (!m) throw new Error('nieznany znak w „' + s + '” przy ' + at);
    t.push(m[1] !== undefined ? { n: +m[1] } : m[2] !== undefined ? { id: m[2] } : m[3] !== undefined ? { s: m[3] } : { op: m[4] });
  }
  return t;
}
const cache = new Map();
// zwraca funkcję ctx → wartość (liczba albo napis)
export function wyrazenie(src) {
  if (cache.has(src)) return cache.get(src);
  const t = tokeny(src); let i = 0;
  const jest = op => t[i] && t[i].op === op, wez = op => { if (!jest(op)) throw new Error('oczekiwano „' + op + '” w „' + src + '”'); i++; };
  const bin = (dalej, ops, f) => () => { let a = dalej(); while (t[i] && ops.includes(t[i].op)) { const op = t[i++].op, b = dalej(), l = a; a = c => f(op, l(c), b(c)); } return a; };
  const prim = () => {
    const x = t[i++]; if (!x) throw new Error('niepełne wyrażenie „' + src + '”');
    if (x.n !== undefined) return () => x.n;
    if (x.s !== undefined) return () => x.s;
    if (x.op === '(') { const e = tern(); wez(')'); return e; }
    if (x.op === '-') { const e = prim(); return c => -e(c); }
    if (x.op === '!') { const e = prim(); return c => !e(c); }
    if (x.id) {
      if (jest('(')) {
        i++; const f = FUN[x.id]; if (!f) throw new Error('nieznana funkcja ' + x.id);
        const a = []; if (!jest(')')) { a.push(tern()); while (jest(',')) { i++; a.push(tern()); } } wez(')');
        return c => f(...a.map(e => e(c)));
      }
      if (x.id === 'pi') return () => Math.PI;
      return c => { if (!Object.hasOwn(c, x.id)) throw new Error('nieznana nazwa ' + x.id); return c[x.id]; };
    }
    throw new Error('nieoczekiwane „' + x.op + '” w „' + src + '”');
  };
  const mul = bin(prim, ['*', '/', '%'], (o, a, b) => (o === '*' ? a * b : o === '/' ? a / b : a % b));
  const add = bin(mul, ['+', '-'], (o, a, b) => (o === '+' ? a + b : a - b));
  const cmp = bin(add, ['==', '!=', '<', '>', '<=', '>='], (o, a, b) => ({ '==': a === b, '!=': a !== b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b })[o]);
  const and = bin(cmp, ['&&'], (o, a, b) => a && b), or = bin(and, ['||'], (o, a, b) => a || b);
  function tern() { const w = or(); if (!jest('?')) return w; i++; const a = tern(); wez(':'); const b = tern(); return c => (w(c) ? a(c) : b(c)); }
  const e = tern(); if (i < t.length) throw new Error('nadmiar w „' + src + '”');
  cache.set(src, e); return e;
}
const licz = (v, c) => (typeof v === 'number' ? v : wyrazenie(String(v))(c));
function num(v, c) { const x = licz(v, c); if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('to nie liczba: ' + v); return x; }

/* ---------- wczytanie ---------- */
export async function wczytajKatalog(pobierz = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ': ' + r.status); return r.json(); })) {
  const polaczenia = await pobierz('katalog/polaczenia.json'), spis = await pobierz('katalog/czesci/spis.json');
  const czesci = {};
  for (const id of spis) czesci[id] = await pobierz('katalog/czesci/' + id + '.json');
  let modele = []; try { modele = await pobierz('katalog/modele/spis.json'); } catch (e) {}   // gotowe modele: [{ id, nazwa }]
  return { polaczenia, czesci, stale: polaczenia.stale, modele: Array.isArray(modele) ? modele : [] };
}

export function domyslne(czesc) { const o = {}; for (const p of czesc.parametry) o[p.id] = p.domyslnie; return o; }
// wartość dozwolona dla parametru (spoza listy albo zakresu → najbliższa dozwolona)
export function popraw(p, v) {
  if (p.typ === 'lista') return p.opcje.some(o => o.id === v) ? v : p.domyslnie;
  if (Array.isArray(p.wartosci)) { const x = v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(+v) ? +v : p.domyslnie; return p.wartosci.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)); }
  const k = p.krok || 1, x = Math.round((v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(+v) ? +v : p.domyslnie) / k) * k;
  return Math.min(p.max, Math.max(p.min, x));
}
export function kontekst(kat, czesc, par) {
  const c = { ...kat.stale };
  for (const p of czesc.parametry) c[p.id] = popraw(p, par[p.id]);
  for (const [k, v] of Object.entries(czesc.zmienne || {})) c[k] = licz(v, c);
  return c;
}

/* ---------- bryła ---------- */
// wynik: lista prostych brył z liczbami i macierzą położenia (w jednostkach LDraw, w układzie części)
export function bryla(kat, czesc, par, c = kontekst(kat, czesc, par)) {
  const out = [];
  const idz = (lista, m, c) => {
    for (const b of lista) {
      if (b.gdy !== undefined && !licz(b.gdy, c)) continue;
      if (b.ksztalt === 'powtorz') {
        const ile = Math.round(num(b.ile, c)), os = OSIE[b.os];
        if (!(ile >= 0 && ile <= MAX_POWTORZ) || !os) throw new Error('powtorz: od 0 do ' + MAX_POWTORZ + ' razy wokół osi x, y albo z');
        if (out.length + ile > 4 * MAX_POWTORZ) throw new Error('za dużo brył w przepisie');
        for (let k = 0; k < ile; k++) idz(b.elementy, razy(m, obrot(os, 360 * k / ile)), { ...c, k });
        continue;
      }
      const sr = (b.srodek || [0, 0, 0]).map(v => num(v, c)), mm = razy(m, przesun(...sr)), x = { ksztalt: b.ksztalt, rola: b.rola || czesc.rola || 'korpus', macierz: mm };
      if (b.ksztalt === 'prostopadloscian') x.rozmiar = b.rozmiar.map(v => num(v, c));
      else if (b.ksztalt === 'kula') Object.assign(x, { r: num(b.r, c), segmenty: Math.min(MAX_SEGMENTY, Math.max(8, Math.round(+b.segmenty) || 32)) });
      else if (b.ksztalt === 'walec') Object.assign(x, { os: b.os || 'z', r: num(b.r, c), r2: b.r2 !== undefined ? num(b.r2, c) : undefined, h: num(b.h, c), segmenty: Math.min(MAX_SEGMENTY, Math.max(8, Math.round(+b.segmenty) || 48)) });
      else if (b.ksztalt === 'profil') Object.assign(x, { os: b.os || 'y', grubosc: num(b.grubosc, c), punkty: b.punkty.map(q => q.map(v => num(v, c))) });
      else throw new Error('nieznany kształt ' + b.ksztalt);
      out.push(x);
    }
  };
  idz(czesc.bryla, JEDN, c);
  return out;
}

/* ---------- zaczepy ---------- */
function zakres(r, c) {
  if (!r) return null;
  const z = [Math.round(num(r[0], c)), Math.round(num(r[1], c))];
  if (z[1] - z[0] > MAX_ZAKRES) throw new Error('za dużo zaczepów w jednej grupie (najwyżej ' + MAX_ZAKRES + ')');
  return z;
}
function jeden(d, c, i, j, poza) {
  const cc = { ...c, i, j };
  return { id: [d.grupa, i, j].filter(v => v !== undefined).join(':'), grupa: d.grupa, typ: d.typ, rola: d.rola || 'gniazdo',
    przelotowy: !!d.przelotowy, dlugosc: d.dlugosc !== undefined ? num(d.dlugosc, cc) : 0,
    p: d.p.map(v => num(v, cc)), n: d.n.slice(), poza: !!poza };
}
// wszystkie zaczepy części przy tych parametrach
export function zaczepy(kat, czesc, par, c = kontekst(kat, czesc, par)) {
  const out = [];
  for (const d of czesc.zaczepy) {
    if (d.gdy !== undefined && !licz(d.gdy, c)) continue;
    const ri = zakres(d.i, c), rj = zakres(d.j, c);
    if (!ri) { out.push(jeden(d, c)); continue; }
    const pomin = (i, j) => d.pomin !== undefined && licz(d.pomin, { ...c, i, j });
    for (let i = ri[0]; i <= ri[1]; i++) {
      if (!rj) { if (!pomin(i)) out.push(jeden(d, c, i)); continue; }
      for (let j = rj[0]; j <= rj[1]; j++) if (!pomin(i, j)) out.push(jeden(d, c, i, j));
    }
  }
  return out;
}
// jeden zaczep po nazwie, także taki, którego przy obecnych parametrach już nie ma (poza: true) —
// element na nim nadal stoi, a program tylko ostrzega
export function zaczep(kat, czesc, par, id, c = kontekst(kat, czesc, par)) {
  const [g, ...ix] = String(id).split(':'), d = czesc.zaczepy.find(z => z.grupa === g);
  if (!d) return null;
  const i = ix[0] !== undefined ? +ix[0] : undefined, j = ix[1] !== undefined ? +ix[1] : undefined;
  if ((d.i && !Number.isInteger(i)) || (d.j && !Number.isInteger(j))) return null;
  const ri = zakres(d.i, c), rj = zakres(d.j, c), wylaczony = d.gdy !== undefined && !licz(d.gdy, c);
  const poza = wylaczony || (ri && (i < ri[0] || i > ri[1])) || (rj && (j < rj[0] || j > rj[1])) || (d.pomin !== undefined && !!licz(d.pomin, { ...c, i, j }));
  return jeden(d, c, i, j, poza);
}
// nazwy zaczepów, którymi część przypina się do rodzica (pierwszy wyznacza położenie)
export function mocowanie(kat, czesc, par, c = kontekst(kat, czesc, par)) {
  return (czesc.mocowanie || []).map(([g, ...ix]) => [g, ...ix.map(v => Math.round(num(v, c)))].join(':'));
}
// pudełko brył (wynik bryla()) w układzie części: { min, max }; dla walca i profilu z zapasem (pudełko obrotu)
export function pudelko(prymitywy) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const b of prymitywy) {
    if (b.rola === 'otwor') continue;
    let lo, hi;   // pudełko bryły w jej własnym układzie
    if (b.ksztalt === 'prostopadloscian') { hi = b.rozmiar.map(v => v / 2); lo = hi.map(v => -v); }
    else if (b.ksztalt === 'kula') { hi = [b.r, b.r, b.r]; lo = hi.map(v => -v); }
    else if (b.ksztalt === 'walec') { const r = Math.max(b.r, b.r2 || 0); hi = [r, r, r]; hi['xyz'.indexOf(b.os)] = b.h / 2; lo = hi.map(v => -v); }
    else {
      const A = b.punkty.map(q => q[0]), B = b.punkty.map(q => q[1]), a = [Math.min(...A), Math.max(...A)], c = [Math.min(...B), Math.max(...B)], g = [-b.grubosc / 2, b.grubosc / 2];
      const [x, y, z] = b.os === 'y' ? [a, g, c] : b.os === 'x' ? [g, a, c] : [a, c, g]; lo = [x[0], y[0], z[0]]; hi = [x[1], y[1], z[1]];
    }
    for (let k = 0; k < 8; k++) {
      const q = [k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]], m = b.macierz;
      for (let i = 0; i < 3; i++) { const v = m[i] * q[0] + m[4 + i] * q[1] + m[8 + i] * q[2] + m[12 + i]; if (v < min[i]) min[i] = v; if (v > max[i]) max[i] = v; }
    }
  }
  return { min, max };
}
// wartość wyrażenia części przy tych parametrach (np. ile modułów osi zajmuje)
export function wartosc(kat, czesc, par, wyr) { return num(wyr, kontekst(kat, czesc, par)); }
// kierunek „do góry” przy druku, w układzie części
export const goraDruku = czesc => (czesc.druk && Array.isArray(czesc.druk.gora) ? czesc.druk.gora.slice(0, 3).map(Number) : [0, 0, 1]);
export function para(kat, element, w) { return kat.polaczenia.pary.find(p => p.element === element && p.w === w) || null; }

// Katalog: połączenia i części jako dane. Przepis na bryłę to dane z wyrażeniami na parametrach, nigdy kod —
// wyrażenia liczy własny, mały kalkulator (bez eval), więc przepis od Claude'a nie może niczego uruchomić.
// Jednostki LDraw: 1 = 0,4 mm, moduł M = 20. Osie: Z w górę. Szczegóły w ARCHITEKTURA.md.
import { JEDN, razy, przesun, obrot, OSIE } from './macierze.js';

/* ---------- kalkulator wyrażeń ---------- */
const FUN = Object.assign(Object.create(null), { min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs, sqrt: Math.sqrt,
  sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180) });
// granice, żeby przepis (np. od Claude'a) nie zawiesił programu
const MAX_POWTORZ = 256, MAX_ZAKRES = 200, MAX_SEGMENTY = 128, MAX_BRYL = 1024;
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
  const add = bin(mul, ['+', '-'], (o, a, b) => { if (typeof a !== 'number' || typeof b !== 'number') throw new Error('dodawać i odejmować można tylko liczby'); return o === '+' ? a + b : a - b; });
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
  // spis: kategorie półki z listami części („os” to łącznik programu, nie ma przepisu)
  const kategorie = (Array.isArray(spis) ? [{ id: 'czesci', nazwa: 'Części', czesci: spis }] : spis.kategorie).map(k => ({ id: k.id, nazwa: k.nazwa, lego: !!k.lego, ikona: k.ikona, czesci: k.czesci.slice() }));
  const czesci = {};
  for (const k of kategorie) for (const id of k.czesci) if (id !== 'os' && !czesci[id]) czesci[id] = await pobierz('katalog/czesci/' + id + '.json');
  // części schowane z półki (wymyślone, zastąpione prawdziwymi) — wczytane, żeby stare pliki dalej się otwierały
  for (const id of spis.ukryte || []) if (!czesci[id]) czesci[id] = await pobierz('katalog/czesci/' + id + '.json');
  let modele = []; try { modele = await pobierz('katalog/modele/spis.json'); } catch (e) {}   // gotowe modele: [{ id, nazwa }]
  let numery = {}; try { numery = (await pobierz('katalog/numery-lego.json')).czesci || {}; } catch (e) {}   // numery LEGO do listy zakupów
  return { polaczenia, czesci, kategorie, stale: polaczenia.stale, modele: Array.isArray(modele) ? modele : [], numery };
}
// numer części LEGO (BrickLink) dla rodzaju i parametrów: { numer, pewny } albo null, gdy nie znamy numeru
export function numerLego(kat, typ, par = {}) {
  const n = kat.numery && kat.numery[typ]; if (!n) return null;
  const k = (n.klucz || []).map(p => String(par[p])).join('/') || '*', numer = n.numery[k];
  return numer ? { numer, pewny: !(n.niepewne || []).includes(k) } : null;
}

export function domyslne(czesc) { const o = {}; for (const p of czesc.parametry) o[p.id] = p.domyslnie; return o; }
// wartość dozwolona dla parametru (spoza listy albo zakresu → najbliższa dozwolona)
export function popraw(p, v) {
  if (p.typ === 'lista') return p.opcje.some(o => o.id === v) ? v : p.domyslnie;
  if (Array.isArray(p.wartosci)) { const x = v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(+v) ? +v : p.domyslnie; return p.wartosci.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)); }
  // kroki liczą się od najmniejszej wartości (min 5, krok 2 → 5, 7, 9…)
  const k = p.krok || 1, w = v !== null && v !== '' && typeof v !== 'boolean' && Number.isFinite(+v) ? +v : p.domyslnie, ile = Math.round((p.max - p.min) / k);
  return +(p.min + Math.min(ile, Math.max(0, Math.round((w - p.min) / k))) * k).toFixed(6);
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
        for (let k = 0; k < ile; k++) idz(b.elementy, razy(m, obrot(os, 360 * k / ile)), { ...c, k });
        continue;
      }
      if (b.ksztalt === 'szereg') {   // kopie przesuwane o „krok” (zęby listwy, ogniwa gąsienicy)
        const ile = Math.round(num(b.ile, c)), kr = (b.krok || []).map(v => num(v, c));
        if (!(ile >= 0 && ile <= MAX_POWTORZ) || kr.length !== 3) throw new Error('szereg: od 0 do ' + MAX_POWTORZ + ' razy z krokiem [x, y, z]');
        for (let k = 0; k < ile; k++) idz(b.elementy, razy(m, przesun(kr[0] * k, kr[1] * k, kr[2] * k)), { ...c, k });
        continue;
      }
      const sr = (b.srodek || [0, 0, 0]).map(v => num(v, c)), mm = razy(m, przesun(...sr)), x = { ksztalt: b.ksztalt, rola: b.rola || czesc.rola || 'korpus', macierz: mm };
      if (b.ksztalt === 'prostopadloscian') x.rozmiar = b.rozmiar.map(v => num(v, c));
      else if (b.ksztalt === 'kula') Object.assign(x, { r: num(b.r, c), segmenty: Math.min(MAX_SEGMENTY, Math.max(8, Math.round(+b.segmenty) || 32)) });
      else if (b.ksztalt === 'walec') Object.assign(x, { os: b.os || 'z', r: num(b.r, c), r2: b.r2 !== undefined ? num(b.r2, c) : undefined, h: num(b.h, c), segmenty: Math.min(MAX_SEGMENTY, Math.max(8, Math.round(+b.segmenty) || 48)) });
      else if (b.ksztalt === 'profil') Object.assign(x, { os: b.os || 'y', grubosc: num(b.grubosc, c), punkty: b.punkty.map(q => q.map(v => num(v, c))) });
      else throw new Error('nieznany kształt ' + b.ksztalt);
      if (out.length >= MAX_BRYL) throw new Error('za dużo brył w przepisie (najwyżej ' + MAX_BRYL + ')');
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
    p: d.p.map(v => num(v, cc)), n: d.n.slice(), poza: !!poza, ...(d.obrotowy ? { obrotowy: true } : {}) };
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

/* ---------- sprawdzian przepisu (części od Claude'a i własne) ---------- */
// Przepis z zewnątrz jest obcymi danymi: bierzemy z niego tylko znane pola o znanych kształtach, liczymy go na próbę
// przy skrajnych wartościach parametrów i oddajemy listę błędów zwykłymi słowami (wracają do Claude'a do poprawki).
// → { bledy: [napisy], czesc: oczyszczona kopia (gdy bledy jest puste) }
const NAZWA_ID = /^[a-z][a-z0-9_]{0,23}$/, ZAJETE = new Set(['M', 'LUZ', 'MM', 'pi', 'i', 'j', 'k', ...Object.keys(FUN)]);
const ID_ZAJETE = ['os', 'kolek', 'kolek-tarcie', 'kolek-bez-tarcia'];   // nazwy łączników programu
const ROLE_BRYL = ['korpus', 'nadbudowa', 'dodatek', 'opona', 'felga', 'otwor'];
// swoj: część z katalogu programu — wolno jej leżeć poza rastrem (belka kątowa), jeśli sama to zaznacza
export function sprawdzPrzepis(kat, x, swoj = false) {
  const b = [], zle = t => { b.push(t); }, napis = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
  const wyr = v => typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && v.length <= 200;
  if (!x || typeof x !== 'object' || Array.isArray(x)) return { bledy: ['Przepis musi być obiektem JSON.'] };
  if (x.format !== 'klocki-czesc') zle('Pole „format” musi mieć wartość "klocki-czesc".');
  if (typeof x.id !== 'string' || !/^[a-z][a-z0-9-]{1,30}$/.test(x.id) || ID_ZAJETE.includes(x.id)) zle('Pole „id”: małe litery, cyfry i myślniki, od 2 do 31 znaków, zaczyna się literą.');
  if (!napis(x.nazwa, 40)) zle('Pole „nazwa”: krótka polska nazwa części (do 40 znaków).');
  const c = { format: 'klocki-czesc', wersja: 1, id: x.id, nazwa: x.nazwa, pochodzenie: 'claude', rola: ROLE_BRYL.slice(0, 3).includes(x.rola) ? x.rola : 'dodatek', parametry: [], zmienne: {}, bryla: [], zaczepy: [], mocowanie: [] };
  // parametry
  if (!Array.isArray(x.parametry) || x.parametry.length > 6) zle('„parametry”: najwyżej 6 parametrów.');
  else for (const p of x.parametry) {
    if (!p || typeof p.id !== 'string' || !NAZWA_ID.test(p.id) || ZAJETE.has(p.id)) { zle('Parametr: „id” to krótka nazwa z małych liter (nie M, LUZ, MM, pi, i, j, k ani nazwa funkcji): ' + JSON.stringify(p && p.id)); continue; }
    if (c.parametry.some(q => q.id === p.id)) { zle('Parametr „' + p.id + '” występuje dwa razy.'); continue; }
    if (!napis(p.nazwa, 30)) { zle('Parametr „' + p.id + '”: brak pola „nazwa”.'); continue; }
    if (p.typ === 'lista') {
      if (!Array.isArray(p.opcje) || p.opcje.length < 2 || p.opcje.length > 6 || p.opcje.some(o => !o || !NAZWA_ID.test(o.id) || !napis(o.nazwa, 20))) { zle('Parametr „' + p.id + '”: lista potrzebuje od 2 do 6 opcji { id, nazwa }.'); continue; }
      if (!p.opcje.some(o => o.id === p.domyslnie)) { zle('Parametr „' + p.id + '”: „domyslnie” musi być jedną z opcji.'); continue; }
      c.parametry.push({ id: p.id, nazwa: p.nazwa, typ: 'lista', opcje: p.opcje.map(o => ({ id: o.id, nazwa: o.nazwa })), domyslnie: p.domyslnie });
    } else if (['moduly', 'mm', 'liczba'].includes(p.typ)) {
      const k = p.krok === undefined ? 1 : p.krok;
      if (![p.min, p.max, k, p.domyslnie].every(Number.isFinite) || p.min >= p.max || k <= 0 || (p.max - p.min) / k > 64 || p.domyslnie < p.min || p.domyslnie > p.max) { zle('Parametr „' + p.id + '”: potrzebne liczby min < max, krok > 0 (najwyżej 64 kroki) i domyslnie w zakresie.'); continue; }
      c.parametry.push({ id: p.id, nazwa: p.nazwa, typ: p.typ, min: p.min, max: p.max, ...(k !== 1 ? { krok: k } : {}), domyslnie: popraw({ typ: p.typ, min: p.min, max: p.max, krok: k, domyslnie: p.min }, p.domyslnie) });
    } else zle('Parametr „' + p.id + '”: „typ” to lista, moduly, mm albo liczba.');
  }
  // zmienne
  if (x.zmienne !== undefined) {
    if (!x.zmienne || typeof x.zmienne !== 'object' || Array.isArray(x.zmienne) || Object.keys(x.zmienne).length > 20) zle('„zmienne”: obiekt z najwyżej 20 wyrażeniami.');
    else for (const [k, v] of Object.entries(x.zmienne)) { if (!/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(k) || ZAJETE.has(k) || c.parametry.some(p => p.id === k) || !wyr(v)) zle('Zmienna „' + k + '”: zła nazwa albo wyrażenie.'); else c.zmienne[k] = v; }
  }
  // bryła
  const trojka = v => Array.isArray(v) && v.length === 3 && v.every(wyr);
  const bryly = (l, gleboko) => {
    const out = [];
    if (!Array.isArray(l) || !l.length || l.length > 40) { zle('„bryla”: od 1 do 40 prostych brył.'); return out; }
    for (const p of l) {
      if (!p || typeof p !== 'object') { zle('Bryła musi być obiektem.'); continue; }
      const o = { ksztalt: p.ksztalt };
      if (p.gdy !== undefined) { if (!wyr(p.gdy)) { zle('Bryła: „gdy” musi być wyrażeniem.'); continue; } o.gdy = p.gdy; }
      if (p.rola !== undefined) { if (!ROLE_BRYL.includes(p.rola)) { zle('Bryła: „rola” to jedna z: ' + ROLE_BRYL.join(', ') + '.'); continue; } o.rola = p.rola; }
      if (p.ksztalt === 'powtorz') {
        if (gleboko || !OSIE[p.os] || !wyr(p.ile)) { zle('„powtorz”: potrzebne „os” (x, y, z), „ile” i „elementy”; nie zagnieżdżaj powtórzeń.'); continue; }
        o.os = p.os; o.ile = p.ile; o.elementy = bryly(p.elementy, true); out.push(o); continue;
      }
      if (p.ksztalt === 'szereg') {
        if (gleboko || !wyr(p.ile) || !trojka(p.krok)) { zle('„szereg”: potrzebne „ile”, „krok” [x, y, z] i „elementy”; nie zagnieżdżaj powtórzeń.'); continue; }
        o.ile = p.ile; o.krok = p.krok.slice(); o.elementy = bryly(p.elementy, true); out.push(o); continue;
      }
      if (p.srodek !== undefined) { if (!trojka(p.srodek)) { zle('Bryła: „srodek” to trzy wyrażenia [x, y, z].'); continue; } o.srodek = p.srodek.slice(); }
      if (p.ksztalt === 'prostopadloscian') { if (!trojka(p.rozmiar)) { zle('Prostopadłościan: „rozmiar” to trzy wyrażenia.'); continue; } o.rozmiar = p.rozmiar.slice(); }
      else if (p.ksztalt === 'walec') { if (!wyr(p.r) || !wyr(p.h) || (p.os !== undefined && !OSIE[p.os]) || (p.r2 !== undefined && !wyr(p.r2))) { zle('Walec: potrzebne „r”, „h” i „os” (x, y, z).'); continue; } Object.assign(o, { os: p.os || 'z', r: p.r, h: p.h }); if (p.r2 !== undefined) o.r2 = p.r2; if (Number.isFinite(p.segmenty)) o.segmenty = p.segmenty; }
      else if (p.ksztalt === 'kula') { if (!wyr(p.r)) { zle('Kula: potrzebne „r”.'); continue; } o.r = p.r; }
      else if (p.ksztalt === 'profil') {
        if (!Array.isArray(p.punkty) || p.punkty.length < 3 || p.punkty.length > 40 || p.punkty.some(q => !Array.isArray(q) || q.length !== 2 || !q.every(wyr)) || !wyr(p.grubosc) || (p.os !== undefined && !OSIE[p.os])) { zle('Profil: od 3 do 40 punktów [a, b], „grubosc” i „os”.'); continue; }
        Object.assign(o, { os: p.os || 'y', grubosc: p.grubosc, punkty: p.punkty.map(q => q.slice()) });
      } else { zle('Nieznany kształt „' + p.ksztalt + '”. Są: prostopadloscian, walec, kula, profil, powtorz, szereg.'); continue; }
      out.push(o);
    }
    return out;
  };
  c.bryla = bryly(x.bryla, false);
  // zaczepy i mocowanie
  if (!Array.isArray(x.zaczepy) || !x.zaczepy.length || x.zaczepy.length > 12) zle('„zaczepy”: od 1 do 12 grup.');
  else for (const z of x.zaczepy) {
    const osiowy = Array.isArray(z && z.n) && z.n.length === 3 && z.n.every(v => v === 0 || v === 1 || v === -1) && z.n.filter(v => v !== 0).length === 1;
    if (!z || typeof z.grupa !== 'string' || !NAZWA_ID.test(z.grupa) || c.zaczepy.some(q => q.grupa === z.grupa) || !['okragly', 'krzyzowy', 'suwak', 'prowadnica'].includes(z.typ) || !['gniazdo', 'podstawa'].includes(z.rola) || !trojka(z.p) || !osiowy) { zle('Zaczep „' + (z && z.grupa) + '”: potrzebne „grupa” (bez powtórzeń), „typ” (okragly, krzyzowy), „rola” (gniazdo, podstawa), „p” (trzy wyrażenia) i „n” (kierunek wzdłuż jednej osi, np. [0, 0, 1]).'); continue; }
    const o = { grupa: z.grupa, typ: z.typ, rola: z.rola, p: z.p.slice(), n: z.n.slice() };
    for (const r of ['i', 'j']) if (z[r] !== undefined) { if (!Array.isArray(z[r]) || z[r].length !== 2 || !z[r].every(wyr)) { zle('Zaczep „' + z.grupa + '”: zakres „' + r + '” to [od, do].'); continue; } o[r] = z[r].slice(); }
    if (z.j !== undefined && z.i === undefined) zle('Zaczep „' + z.grupa + '”: zakres „j” wymaga zakresu „i”.');
    if (z.gdy !== undefined && wyr(z.gdy)) o.gdy = z.gdy;
    if (z.pomin !== undefined && wyr(z.pomin)) o.pomin = z.pomin;
    if (z.obrotowy === true && z.typ === 'krzyzowy') o.obrotowy = true;   // wyjście silnika: oś w tym otworze się kręci
    if (z.typ === 'prowadnica') { if (!wyr(z.dlugosc)) { zle('Zaczep „' + z.grupa + '”: prowadnica potrzebuje „dlugosc” (skok).'); continue; } o.dlugosc = z.dlugosc; }
    else if (z.przelotowy === true) { if (!wyr(z.dlugosc)) { zle('Zaczep „' + z.grupa + '”: otwór przelotowy potrzebuje „dlugosc”.'); continue; } o.przelotowy = true; o.dlugosc = z.dlugosc; }
    c.zaczepy.push(o);
  }
  if (!Array.isArray(x.mocowanie) || x.mocowanie.length < 1 || x.mocowanie.length > 2 || x.mocowanie.some(m => !Array.isArray(m) || !m.length || m.length > 3 || typeof m[0] !== 'string' || !m.slice(1).every(wyr))) zle('„mocowanie”: jedna albo dwie pozycje [grupa, numery…], którymi część przypina się do innej.');
  else c.mocowanie = x.mocowanie.map(m => m.slice());
  if (x.kolek === 'kolek-bez-tarcia') c.kolek = x.kolek;
  if (x.naOsi !== undefined && wyr(x.naOsi)) c.naOsi = x.naOsi;
  if (x.pas !== undefined && wyr(x.pas)) c.pas = x.pas;   // promień, po którym biegnie łańcuch albo gumka
  // części mechaniczne: zębatka (liczba zębów), rodzaj zazębienia, listwa zębata, belki na kołkach
  if (x.zebatka !== undefined && wyr(x.zebatka)) { c.zebatka = x.zebatka; if (['czolowa', 'stozkowa', 'podwojna', 'koronowa', 'slimak'].includes(x.zazebienie)) c.zazebienie = x.zazebienie; if (x.osZebow === 'z') c.osZebow = 'z'; if (Array.isArray(x.srodekZebow) && x.srodekZebow.length === 3 && x.srodekZebow.every(Number.isFinite)) c.srodekZebow = x.srodekZebow.slice(); }
  if (x.listwa && wyr(x.listwa.dlugosc) && wyr(x.listwa.wysokosc)) c.listwa = { dlugosc: x.listwa.dlugosc, wysokosc: x.listwa.wysokosc };
  // siłownik: obrót osi w wejściu przesuwa suwak w prowadnicy o „skok” jednostek na obrót
  if (x.sruba && typeof x.sruba.naped === 'string' && typeof x.sruba.tor === 'string' && Number.isFinite(x.sruba.skok) && Math.abs(x.sruba.skok) >= 0.1 && Math.abs(x.sruba.skok) <= 200) c.sruba = { naped: x.sruba.naped, tor: x.sruba.tor, skok: x.sruba.skok };
  for (const f of ['kolkiWszedzie', 'mozeSam']) if (x[f] === true) c[f] = true;
  // silnik: true albo { obroty: obroty na minutę bez obciążenia (liczba albo wyrażenie) }
  if (x.silnik === true) c.silnik = true; else if (x.silnik && wyr(x.silnik.obroty)) c.silnik = { obroty: x.silnik.obroty };
  const g = x.druk && x.druk.gora; c.druk = { gora: Array.isArray(g) && g.length === 3 && g.every(v => v === 0 || v === 1 || v === -1) && g.filter(v => v !== 0).length === 1 ? g.slice() : [0, 0, 1] };
  c.ikona = (Array.isArray(x.ikona) ? x.ikona : []).slice(0, 8).filter(e => Array.isArray(e) && typeof e[0] === 'string' && e[1] && typeof e[1] === 'object').map(([t, a]) => [t, Object.fromEntries(Object.entries(a).filter(([k, v]) => typeof v === 'number' || (typeof v === 'string' && v.length < 300)))]);
  if (!c.ikona.length) c.ikona = [['rect', { x: 6, y: 6, width: 16, height: 16, rx: 3 }]];
  if (b.length) return { bledy: b };
  // próba: wartości domyślne, najmniejsze, największe i każda opcja list
  const warianty = [domyslne(c)];
  for (const skr of ['min', 'max']) { const p = domyslne(c); for (const q of c.parametry) if (q.typ !== 'lista') p[q.id] = q[skr]; warianty.push(p); }
  for (const q of c.parametry) if (q.typ === 'lista') for (const o of q.opcje) warianty.push({ ...domyslne(c), [q.id]: o.id });
  // …i każda wartość każdego suwaka z osobna (przepis nie może się wyłożyć gdzieś pośrodku zakresu)
  for (const q of c.parametry) if (q.typ !== 'lista') for (let v = q.min; v <= q.max + 1e-9; v += q.krok || 1) warianty.push({ ...domyslne(c), [q.id]: popraw(q, v) });
  for (const p of warianty) {
    const przy = ' (przy ' + JSON.stringify(p) + ')';
    try {
      const br = bryla(kat, c, p), za = zaczepy(kat, c, p), mo = mocowanie(kat, c, p);
      if (c.zebatka !== undefined) { const n = wartosc(kat, c, p, c.zebatka); if (!(n >= 1 && n <= 200)) zle('„zebatka” musi dawać od 1 do 200 zębów' + przy + '.'); }
      if (c.listwa) { wartosc(kat, c, p, c.listwa.dlugosc); wartosc(kat, c, p, c.listwa.wysokosc); }
      if (c.naOsi !== undefined) { const n = wartosc(kat, c, p, c.naOsi); if (!((n >= 1 && n <= 8) || n === 0.5)) zle('„naOsi” musi dawać od 1 do 8 modułów (albo 0.5)' + przy + '.'); }
      if (!br.some(q => q.rola !== 'otwor')) zle('Bryła jest pusta' + przy + '.');
      if (br.some(q => (q.rozmiar || [q.r, q.h, q.grubosc].filter(v => v !== undefined)).some(v => !(v > 0)))) zle('Bryła ma wymiar zerowy albo ujemny' + przy + '.');
      if (za.length > 400) zle('Za dużo zaczepów' + przy + ': ' + za.length + '.');
      const poza = !(swoj && x.pozaRastrem === true) && za.find(q => q.p.some(v => Math.abs(v / 10 - Math.round(v / 10)) > 1e-9));
      if (poza) zle('Zaczep „' + poza.id + '” leży poza rastrem Technic (położenia muszą być wielokrotnością 10, czyli pół modułu)' + przy + ': ' + poza.p.join(', ') + '.');
      for (const id of mo) { const q = za.find(z => z.id === id); if (!q) zle('Mocowanie wskazuje zaczep „' + id + '”, którego nie ma' + przy + '.'); else if (q.rola !== 'podstawa' && !q.przelotowy) zle('Zaczep mocowania „' + id + '” musi mieć rolę „podstawa” (albo być otworem przelotowym).'); }
      const pu = pudelko(br), roz = [0, 1, 2].map(i => (pu.max[i] - pu.min[i]) * 0.4);
      if (Math.max(...roz) > 250) zle('Część jest za duża na stół drukarki 256 mm' + przy + ': ' + roz.map(v => Math.round(v)).join(' × ') + ' mm.');
    } catch (e) { zle('Nie da się policzyć przepisu' + przy + ': ' + e.message + '.'); }
    if (b.length > 8) break;
  }
  return b.length ? { bledy: [...new Set(b)] } : { bledy: [], czesc: c };
}

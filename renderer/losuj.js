// Losuj: dziwny pojazd jednym przyciskiem, zwykle z jednym mechanizmem (silnik, machające ręce, przekładnia). Składa go tymi samymi krokami co użytkownik (kadłub, koła, części na wolne
// miejsca), a część, która weszłaby w inną, odkłada. Bez okna — działa też w node (sprawdziany).
import { Model } from './model.js';
import { Mechanika } from './mechanika.js';
import { budowa, MODELE } from './maszyny.js';

// mały generator liczb losowych z ziarnem (mulberry32), żeby ten sam numer dawał ten sam pojazd
export function los(ziarno) {
  let a = ziarno >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (od, do_) => od + Math.floor(f() * (do_ - od + 1));
  f.z = l => l[Math.floor(f() * l.length)];
  f.szansa = p => f() < p;
  return f;
}

// losowe parametry części: każdy z jej zakresu (z krokiem albo listą wartości)
function parametry(c, r) {
  const o = {};
  for (const p of c.parametry) {
    if (p.typ === 'lista') o[p.id] = r.z(p.opcje).id;
    else if (Array.isArray(p.wartosci)) o[p.id] = r.z(p.wartosci);
    else { const k = p.krok || 1; o[p.id] = p.min + r.int(0, Math.round((p.max - p.min) / k)) * k; }
  }
  return o;
}
const czysto = (m, e) => !m.uwagi().has(e.id) && !m.uklad().get(e.id).ostrzezenia.length;

/* ---------- mechanizmy: stawiane na bloku (małym kadłubie) na wierzchu pojazdu ---------- */
const naOs = (m, typ, os, k, par) => (m.wolneNaOsi(os, m.naOsi(typ, par ? m.poprawione(m.czesc({ typ }), par) : undefined) || 1).includes(k) ? m.dodaj(typ, { el: os, z: m.zaczep(os, 'poz:' + k) }, par) : null);
const wBok = (m, typ, b, zid, strona, par) => { const mj = m.miejsca(typ, null, par).find(x => x.el === b && x.z.id === zid && (strona ? x.strona === strona : !x.strona)); return mj ? m.dodaj(typ, mj, par) : null; };
// strona otworu części e, która leży bliżej (blizej = true) albo dalej od środka bloku
const stronaOtworu = (m, typ, e, zid, par, blizej) => m.miejsca(typ, null, par).filter(x => x.el === e && x.z.id === zid && x.strona).sort((a, b) => (Math.abs(m.wSwiecie(e, a.z, a.strona).p[1]) - Math.abs(m.wSwiecie(e, b.z, b.strona).p[1])) * (blizej ? 1 : -1))[0];
function spnij(m, a, za, b, zb) {
  for (const A of m.otworyDoSpiecia(a).filter(x => x.z.id === za)) for (const B of m.otworyDoSpiecia(b).filter(x => x.z.id === zb)) {
    const s = m.spnij(A, B), mech = new Mechanika(m); mech.przelicz();
    if (!mech.konflikty.some(k => k.rodzaj === 'spiecie')) return s;
    m.rozepnij(s.id);
  }
  return null;
}
// każdy przepis oddaje listę dodanych części (do usunięcia, gdyby coś nie wyszło) albo null
const MECHANIZMY = {
  // silnik: cylindry po bokach bloku, korby na wspólnej osi, korbowody spięte z tłokami
  silnik(m, r, b) {
    const sz = m.parametry(b).sz, os = wBok(m, 'os', b, 'bok:1', 0, { dlugosc: 12 }); if (!os) return null;
    const out = [os], strony = r.szansa(0.6) ? [1, -1] : [1];
    for (const st of strony) {
      const cyl = wBok(m, 'cylinder', b, st === 1 ? 'bok:0' : 'bok:2', st, { skok: 3 }); if (!cyl) return out;
      out.push(cyl);
      const tl = m.dodaj('tlok', m.miejsca('tlok').find(x => x.el === cyl)), kr = naOs(m, 'korba', os, (sz + 5) * st, { rodzaj: 'otwor', dl: 2 }); if (!kr) return out;
      if (st === -1) { m.obroc(kr); m.obroc(kr); }
      const mj = stronaOtworu(m, 'belka', kr, 'czop', { dl: 3 }, true); if (!mj) return out;
      const rod = m.dodaj('belka', mj, { dl: 3 }); if (!spnij(m, rod, 'otw:2', tl, 'sworzen')) return out;
    }
    naOs(m, 'zebatka', os, strony.length === 2 ? sz + 7 : -(sz + 2), { zeby: 24 });
    return out;
  },
  // ręce: korba na osi, łącznik i długa belka-ręka, która macha
  rece(m, r, b) {
    // oś kończy się równo z korbami: w następnej płaszczyźnie chodzą łączniki i nie mogą trafić na oś
    const sz = m.parametry(b).sz, os = wBok(m, 'os', b, 'bok:1', 0, { dlugosc: sz + 2 }); if (!os) return null;
    const out = [os], dl = r.z([7, 9, 11]);
    for (const st of [1, -1]) {
      const kr = naOs(m, 'belka-z-osia', os, (sz + 1) * st, { dl: 2 }); if (!kr) return out;
      if (st === -1) { m.obroc(kr); m.obroc(kr); }
      const reka = wBok(m, 'belka', b, 'bok:6', st, { dl }); if (!reka) return out;
      out.push(reka); m.ustawLuz(reka, true);
      // ręka startuje uniesiona: z czterech ustawień bierzemy to, w którym jej koniec jest najwyżej (pętla domknie się obok)
      let naj = -Infinity, kat = 0; for (const k of [0, 90, 180, 270]) { reka.kat = k; m.zmiana(); const z = m.wSwiecie(reka, m.zaczep(reka, 'otw:' + (dl - 1)), 1).p[2]; if (z > naj) { naj = z; kat = k; } }
      reka.kat = kat; m.zmiana();
      const mj = stronaOtworu(m, 'belka', kr, 'otw:1', { dl: 7 }, false); if (!mj) return out;
      const la = m.dodaj('belka', mj, { dl: 7 }); if (!spnij(m, la, 'otw:6', reka, 'otw:3')) return out;
    }
    return out;
  },
  // przekładnia: korba z małą zębatką kręci dużą, a z nią śmigło-wiatrak albo koło
  przekladnia(m, r, b) {
    const sz = m.parametry(b).sz, para = r.z([[8, 24, 2], [16, 16, 2], [8, 40, 3]]);
    const o1 = wBok(m, 'os', b, 'bok:7', 0, { dlugosc: 8 }), o2 = wBok(m, 'os', b, 'bok:' + (7 - para[2]), 0, { dlugosc: 8 }); if (!o1 || !o2) return [o1, o2].filter(Boolean);
    naOs(m, 'zebatka', o1, sz + 1, { zeby: para[0] }); naOs(m, 'zebatka', o2, sz + 1, { zeby: para[1] });
    naOs(m, 'korba', o1, -(sz + 1), { rodzaj: 'raczka', dl: 2 });
    naOs(m, r.z(['zebatka-podwojna', 'kolo-pasowe', 'krzywka']), o2, -(sz + 3));
    return [o1, o2];
  },
};
function mechanizm(m, r, h) {
  const mj = m.miejsca('kadlub').filter(x => x.el === h && x.z.n && x.z.n[2] === 1 && !x.strona); if (!mj.length) return false;
  for (let i = 0; i < 12; i++) {
    // cokół i na nim blok z otworami: korby i dźwignie kręcą się wtedy nad wierzchem pojazdu, a nie w nim
    const cokol = m.dodaj('kadlub', r.z(mj), { ksztalt: 'skrzynia', dl: 8, sz: 3, wys: 2 });
    const nad = czysto(m, cokol) && m.miejsca('kadlub').find(x => x.el === cokol && x.z.id === 'gora:3:1');
    if (!nad) { m.usun(cokol.id); continue; }
    const b = m.dodaj('kadlub', nad, { ksztalt: 'skrzynia', dl: 8, sz: 3, wys: 2 });
    if (!czysto(m, b)) { m.usun(cokol.id); continue; }
    const przepis = r.z(Object.keys(MECHANIZMY)), dodane = MECHANIZMY[przepis](m, r, b) || [];
    const mech = new Mechanika(m); mech.przelicz();
    const galaz = m.galaz(cokol.id); let dobrze = dodane.length && !mech.konflikty.length && mech.wirniki.size >= 2 && m.uwagi().size === 0 && [...galaz].every(id => !m.el(id) || m.czesc(m.el(id)).lacznik || czysto(m, m.el(id)));
    // mechanizm nie może w nic wchodzić w całym swoim ruchu, nie tylko w ustawieniu wyjściowym
    if (dobrze) {
      const w = [...mech.wirniki.values()].filter(x => galaz.has(x.id)).sort((a, b) => mech.zespol(b).length - mech.zespol(a).length)[0];
      const stan = m.elementy.map(e => [e, e.kat, e.suw]);
      for (let i = 0; w && i < 24 && dobrze; i++) { if (!mech.krec(w, 15) || m.uwagi().size) dobrze = false; }
      for (const [e, k, s] of stan) { e.kat = k; if (s === undefined) delete e.suw; else e.suw = s; } m.zmiana();
    }
    if (dobrze) return true;
    m.usun(cokol.id);
  }
  return false;
}

// Maszyny z klocków Technic do losowania: [id w maszyny.js, jak często]. Każda losuje swoje wymiary generatorem r.
const MASZYNY = [['wieza', 3], ['czworonog', 2], ['szescionog', 2], ['strandbeest', 2], ['szprychy', 2], ['pelzak', 3], ['silnik', 2], ['machacz', 3], ['koparka', 2], ['przekladnia', 1]];
// maszyna jest dobra, gdy nic w niej nie ostrzega, nic się nie blokuje i przez cały ruch napędu nic w nic nie wchodzi
function sprawna(m) {
  const mech = new Mechanika(m); mech.przelicz();
  if (mech.konflikty.length || m.uwagi().size || [...m.uklad().values()].some(u => u.ostrzezenia.length)) return false;
  const ws = [...mech.wirniki.values()], w = ws.find(x => x.czlonkowie.some(id => m.el(id).typ === 'korba')) || ws.find(x => m.el(x.el.rodzic) && m.czesc(m.el(x.el.rodzic)).silnik) || ws.sort((a, b) => mech.zespol(b).length - mech.zespol(a).length)[0];
  if (!w) return true;
  const stan = m.elementy.map(e => [e, e.kat, e.suw]); let dobrze = true;
  for (let i = 0; i < 24 && dobrze; i++) if (!mech.krec(w, 15) || m.uwagi().size) dobrze = false;
  for (const [e, k, s] of stan) { e.kat = k; if (s === undefined) delete e.suw; else e.suw = s; } m.zmiana();
  return dobrze;
}
function maszyna(kat, r) {
  const suma = MASZYNY.reduce((a, x) => a + x[1], 0); let t = r() * suma, id = MASZYNY[0][0];
  for (const [i, waga] of MASZYNY) { if (t < waga) { id = i; break; } t -= waga; }
  if (!MODELE[id]) return null;
  try { const b = budowa(kat, r); MODELE[id][1](b); return sprawna(b.m) ? b.m.doPliku() : null; } catch (e) { return null; }
}

// Oddaje model (dane jak w pliku .klocki): najczęściej maszynę z klocków Technic o losowych wymiarach, czasem pojazd
// z drukowanych części z mechanizmem na wierzchu.
export function losuj(kat, ziarno = Date.now()) {
  const r0 = los(ziarno);
  if (r0.szansa(0.7)) for (let i = 0; i < 3; i++) { const d = maszyna(kat, r0); if (d) return d; }
  return pojazd(kat, ziarno);
}
function pojazd(kat, ziarno) {
  const r = los(ziarno), m = new Model(kat), C = kat.czesci;
  const h = m.dodaj('kadlub', null, { ksztalt: r.z(['skrzynia', 'skrzynia', 'klin']), dl: r.int(7, 14), sz: r.z([4, 5, 6, 6, 7]), wys: r.z([2, 2, 3]) });
  // koła: dwie albo trzy pary, od końców kadłuba do środka; para, która wchodzi w coś, jest odkładana
  const pk = { ...parametry(C.kolo, r), szer: r.z([1, 2, 2, 3]) }; pk.srednica = Math.max(40, pk.srednica);
  // z mechanizmem na wierzchu koła są mniejsze, żeby korby i dźwignie miały miejsce
  const zMech = r.szansa(0.95); if (zMech) pk.srednica = Math.min(pk.srednica, 48);
  const ile = r.z([2, 2, 2, 3]), osie = m.miejsca('kolo').filter(x => x.el === h).map(x => x.z.id);
  const kolej = [osie[0], osie[osie.length - 1], osie[Math.floor(osie.length / 2)], osie[1], osie[osie.length - 2]];
  let par = 0;
  for (const zid of kolej) {
    if (par >= ile) break;
    const mj = m.miejsca('kolo').find(x => x.el === h && x.z.id === zid); if (!mj) continue;
    const k = m.dodaj('kolo', mj, pk);
    if (czysto(m, k) && czysto(m, m.el(k.para))) par++; else m.usun(m.el(k.rodzic).id);
  }
  // nadbudowa i dodatki na wolnych otworach od góry; dziwność mile widziana, kolizje nie
  const proba = (typ, wybor, par2, lustro) => {
    const mj = m.miejsca(typ).filter(x => x.z.n && x.z.n[2] === 1 && !x.strona && (!wybor || wybor(x))); if (!mj.length) return null;
    for (let i = 0; i < 12; i++) {
      const e = m.dodaj(typ, r.z(mj), par2 || parametry(C[typ], r));
      if (r.szansa(0.5) && m.naKolkach(e)) for (let k = r.int(0, 3); k > 0; k--) m.obroc(e);
      if (czysto(m, e)) { if (lustro) { const d = m.lustro(e); if (d && !czysto(m, d)) m.usun(d.id); } return e; }
      m.usun(e.id);
    }
    return null;
  };
  // mechanizm na wierzchu: stawiany przed nadbudową, żeby miał miejsce
  if (zMech) mechanizm(m, r, h); else if (r.szansa(0.35)) proba('kadlub', x => x.el === h, { ksztalt: r.z(['skrzynia', 'klin']), dl: r.int(4, 6), sz: 3, wys: 2 });
  const kab = r.szansa(0.8) ? proba('kabina', x => x.el === h) : null;
  if (kab && r.szansa(0.6)) proba('wiezyczka', x => x.el === kab);
  const dodatki = ['skrzydla', 'antena', 'antena', 'smiglo', 'smiglo', 'chwytak', 'pletwa', 'pletwa', 'wiezyczka'];
  for (let i = r.int(3, 6); i > 0; i--) { const t = r.z(dodatki); proba(t, null, null, t === 'antena' || t === 'pletwa' ? r.szansa(0.6) : false); }
  new Mechanika(m).przelicz();   // zęby w luki, pętle domknięte
  return m.doPliku();
}

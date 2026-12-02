// Losuj: dziwny pojazd jednym przyciskiem. Składa go tymi samymi krokami co użytkownik (kadłub, koła, części na wolne
// miejsca), a część, która weszłaby w inną, odkłada. Bez okna — działa też w node (sprawdziany).
import { Model } from './model.js';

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

// oddaje model (dane jak w pliku .klocki)
export function losuj(kat, ziarno = Date.now()) {
  const r = los(ziarno), m = new Model(kat), C = kat.czesci;
  const h = m.dodaj('kadlub', null, { ksztalt: r.z(['skrzynia', 'skrzynia', 'klin']), dl: r.int(7, 14), sz: r.z([4, 5, 6, 6, 7]), wys: r.z([2, 2, 3]) });
  // koła: dwie albo trzy pary, od końców kadłuba do środka; para, która wchodzi w coś, jest odkładana
  const pk = { ...parametry(C.kolo, r), szer: r.z([1, 2, 2, 3]) }; pk.srednica = Math.max(40, pk.srednica);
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
    for (let i = 0; i < 6; i++) {
      const e = m.dodaj(typ, r.z(mj), par2 || parametry(C[typ], r));
      if (r.szansa(0.5) && m.naKolkach(e)) for (let k = r.int(0, 3); k > 0; k--) m.obroc(e);
      if (czysto(m, e)) { if (lustro) { const d = m.lustro(e); if (d && !czysto(m, d)) m.usun(d.id); } return e; }
      m.usun(e.id);
    }
    return null;
  };
  const kab = r.szansa(0.8) ? proba('kabina', x => x.el === h) : null;
  if (kab && r.szansa(0.6)) proba('wiezyczka', x => x.el === kab);
  if (r.szansa(0.35)) proba('kadlub', x => x.el === h, { ksztalt: r.z(['skrzynia', 'klin']), dl: r.int(4, 6), sz: 3, wys: 2 });
  const dodatki = ['skrzydla', 'antena', 'antena', 'smiglo', 'smiglo', 'chwytak', 'pletwa', 'pletwa', 'wiezyczka'];
  for (let i = r.int(3, 6); i > 0; i--) { const t = r.z(dodatki); proba(t, null, null, t === 'antena' || t === 'pletwa' ? r.szansa(0.6) : false); }
  return m.doPliku();
}

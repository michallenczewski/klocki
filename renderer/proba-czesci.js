// Próba części od Claude'a (i każdej innej): czy pasuje do systemu Klocków, zanim trafi na półkę.
// Bez okna — działa w oknie (bryły liczy wątek) i w node (sprawdziany). Oddaje listę błędów po polsku; pusta lista —
// część jest w porządku. Błędy wracają do Claude'a, który poprawia przepis.
//
//   policz(prymitywy, zaczepy, gora) → { kawalki, objetosc, calosc: { v, t }, blad }   (bryła Manifoldem)
//   przetnij(A, B) → wspólna objętość w mm³; A, B = { v, t, m }                       (próba zazębienia)
import * as K from './katalog.js';
import { Model } from './model.js';
import { Mechanika } from './mechanika.js';

const M = 20, MAKS = 250 / 0.4;   // największy wymiar części: 250 mm
const ZEBY_OK = new Set(['czolowa', 'podwojna']);   // zębatki od Claude'a: na razie tylko czołowe (próba z naszymi)

// wartości parametrów do sprawdzenia: domyślne, skrajne, środek i każda opcja listy
export function warianty(c) {
  const out = [K.domyslne(c)];
  for (const skr of ['min', 'max', 'sr']) {
    const p = K.domyslne(c);
    for (const x of c.parametry) if (x.typ !== 'lista') p[x.id] = skr === 'sr' ? K.popraw(x, (x.min + x.max) / 2) : x[skr];
    out.push(p);
  }
  for (const x of c.parametry) if (x.typ === 'lista') for (const o of x.opcje) out.push({ ...K.domyslne(c), [x.id]: o.id });
  const widziane = new Set(); return out.filter(p => { const k = JSON.stringify(p); if (widziane.has(k)) return false; widziane.add(k); return true; });
}

export async function probaCzesci(kat, c, { policz, przetnij, etap = () => {} } = {}) {
  const bledy = [], zle = t => { if (bledy.length < 12) bledy.push(t); };
  const kat2 = { ...kat, czesci: { ...kat.czesci, [c.id]: c } };

  etap('bryla');
  // 1. każda wartość parametrów: bryła, zaczepy w rastrze, rozmiar, szczelność, otwory z materiałem dookoła
  for (const p of warianty(c)) {
    const opis = 'Przy ' + JSON.stringify(p);
    let b, z;
    try { b = K.bryla(kat2, c, p); z = K.zaczepy(kat2, c, p); } catch (e) { zle(opis + ': ' + e.message); continue; }
    if (!b.length) { zle(opis + ' część nie ma bryły.'); continue; }
    if (!z.length) zle(opis + ' część nie ma żadnego zaczepu — nie da się jej przypiąć.');
    if (new Set(z.map(x => x.id)).size !== z.length) zle(opis + ' dwa zaczepy mają ten sam identyfikator.');
    if (!z.every(x => x.p.every(v => Math.abs(v / 10 - Math.round(v / 10)) < 1e-6))) zle(opis + ' zaczepy leżą poza rastrem (położenia muszą być wielokrotnością 10).');
    if (!z.every(x => x.n.filter(v => Math.abs(v) > 1e-9).length === 1)) zle(opis + ' kierunek zaczepu musi być wzdłuż osi X, Y albo Z.');
    if (!K.mocowanie(kat2, c, p).every(m => z.some(x => x.id === m))) zle(opis + ' „mocowanie” wskazuje zaczep, którego nie ma.');
    const pu = K.pudelko(b.filter(x => x.rola !== 'otwor'));
    if (pu && [0, 1, 2].some(i => pu.max[i] - pu.min[i] > MAKS)) zle(opis + ' część jest większa niż 250 mm.');
    if (policz) {
      const r = await policz(b, z, K.goraDruku(c)), bez = await policz(b, [], K.goraDruku(c));
      if (!r || r.blad) zle(opis + ' nie da się zbudować bryły' + (r && r.blad ? ': ' + r.blad : '') + '.');
      else if (r.kawalki !== 1) zle(opis + ' część rozpada się na ' + r.kawalki + ' kawałki (po wycięciu otworów). Bryły muszą się nachodzić, a wokół otworów musi zostać materiał.');
      else if (bez && bez.objetosc > 0 && r.objetosc < 0.25 * bez.objetosc) zle(opis + ' otwory zjadają prawie całą część — wokół każdego otworu ma zostać ścianka.');
      else if (bez && z.some(x => x.typ === 'okragly' || x.typ === 'krzyzowy') && !(r.objetosc < bez.objetosc - 1)) zle(opis + ' otwory nie przechodzą przez materiał — zaczep leży poza bryłą.');
    }
  }
  if (bledy.length) return bledy;

  etap('montaz');
  // 2. montaż: część przypina się do belki, ramy albo osi tak jak w oknie, bez wchodzenia w nic
  const p0 = K.domyslne(c);
  const ramy = [
    ['belka', m => m.dodaj('belka', null, { dl: 15 })],
    ['rama', m => m.dodaj('rama', null, { rozmiar: 'r7x11' })],
    ['oś w belce', m => { const b = m.dodaj('belka', null, { dl: 15 }); m.dodaj('os', m.miejsca('os').find(x => x.el === b && x.z.id === 'otw:7'), { dlugosc: 8 }); return b; }],
  ];
  let gdzies = 0;
  for (const [nazwa, zrob] of ramy) {
    const m = new Model(kat2); m.scisle = true; zrob(m);
    const miejsca = m.bezKolizji(m.miejsca(c.id, null, p0), mj => m.dodaj(c.id, mj, p0));
    for (const mj of miejsca.slice(0, 6)) {
      const m2 = new Model(kat2); m2.scisle = true; m2.zPliku(m.doPliku()); let e;
      try { e = m2.dodaj(c.id, { ...mj, el: m2.el(mj.el.id) }, p0); } catch (err) { zle('Przypięcie do: ' + nazwa + ' — ' + err.message); continue; }
      const ost = m2.uklad().get(e.id).ostrzezenia; if (ost.length) { zle('Przypięta do: ' + nazwa + ' (' + mj.z.id + ') część dostaje ostrzeżenie: ' + ost[0]); continue; }
      gdzies++;
    }
  }
  if (!gdzies) zle('Części nie da się przypiąć ani do belki, ani do ramy, ani do osi. Sprawdź zaczepy („rola”: „podstawa”, mocowanie, otwory w rastrze co moduł).');
  if (bledy.length || c.zebatka === undefined) return bledy;

  etap('zeby');
  // 3. zębatka: zazębia się z naszą zębatką w rastrze otworów i przez cały obrót zęby się mijają
  const zeby = Math.round(K.wartosc(kat2, c, p0, c.zebatka)), rodz = c.zazebienie || 'czolowa';
  if (!(zeby >= 6 && zeby <= 80) || Math.abs(K.wartosc(kat2, c, p0, c.zebatka) - zeby) > 1e-9) return ['„zebatka” ma być całkowitą liczbą zębów od 6 do 80.'];
  if (!ZEBY_OK.has(rodz)) return ['Na razie przyjmujemy od Claude\'a tylko zębatki czołowe („zazebienie”: „czolowa”) — inne rodzaje nie mają jeszcze próby zazębienia.'];
  if (!c.naOsi) return ['Zębatka musi nasadzać się na oś: pole „naOsi” i zaczep „piasta” (krzyżowy, przelotowy, w środku układu, kierunek [0, 1, 0]).'];
  // nasza zębatka do pary: rozstaw osi (z1 + z2) · 1,25 musi być całą liczbą modułów (otwory belki co moduł)
  const nasze = [8, 16, 24, 40].filter(z => (zeby + z) % 16 === 0);
  if (!nasze.length) return ['Zębatka z ' + zeby + ' zębami nie zazębi się z żadną zębatką LEGO w otworach belki (rozstaw osi to (zęby1 + zęby2) / 2 mm i ma wypaść co 8 mm). Wybierz liczbę zębów podzielną przez 8, np. 8, 16, 24, 32, 40, 48.'];
  const z2 = nasze.includes(24) ? 24 : nasze[0], odst = (zeby + z2) / 16;   // w modułach
  const m = new Model(kat2); m.scisle = true;
  const b = m.dodaj('belka', null, { dl: Math.max(5, odst + 3) });
  const osA = m.dodaj('os', m.miejsca('os').find(x => x.el === b && x.z.id === 'otw:1'), { dlugosc: 4 });
  const osB = m.dodaj('os', m.miejsca('os').find(x => x.el === b && x.z.id === 'otw:' + (1 + odst)), { dlugosc: 4 });
  const naJ = (os, typ, par) => { const l = m.miejsca(typ, null, par).filter(x => x.el === os).sort((a, b2) => Math.abs(a.z.k - 2) - Math.abs(b2.z.k - 2)); return l.length ? m.dodaj(typ, l[0], par) : null; };
  const gA = naJ(osA, c.id, p0), gB = naJ(osB, 'zebatka', { zeby: z2 });
  if (!gA || !gB) return ['Zębatki nie da się nasadzić na oś obok zębatki ' + z2 + ' (sprawdź „naOsi” i zaczep „piasta”).'];
  // obie w tej samej płaszczyźnie
  if (gA.zaczepRodzica !== gB.zaczepRodzica) { gB.zaczepRodzica = gA.zaczepRodzica; m.zmiana(); }
  const mech = new Mechanika(m); mech.przelicz();
  if (!mech.zazebienia.some(x => [x.A.id, x.B.id].includes(gA.id) && [x.A.id, x.B.id].includes(gB.id)))
    return ['Zębatka nie zazębia się z zębatką LEGO ' + z2 + ' w rozstawie ' + odst + ' modułów. Promień podziałowy ma wynosić zęby × 1,25 jednostki, a oś zębów to lokalne Y.'];
  if (mech.konflikty.length) return ['Przy zębatce ' + z2 + ' mechanizm się zacina: ' + mech.konflikty.map(x => x.rodzaj).join(', ') + '.'];
  if (przetnij && policz) {
    const siatka = async e => { const cz = m.czesc(e), par = m.parametry(e); const r = await policz(K.bryla(kat2, cz, par), K.zaczepy(kat2, cz, par), K.goraDruku(cz)); return r && r.calosc; };
    const sA = await siatka(gA), sB = await siatka(gB); if (!sA || !sB) return ['Nie udało się policzyć brył do próby zazębienia.'];
    const wA = mech.wirnik(gA.id); let naj = 0;
    for (let i = 0; i < 12; i++) {
      const u = m.uklad(), v = await przetnij({ ...sA, m: u.get(gA.id).m }, { ...sB, m: u.get(gB.id).m }); naj = Math.max(naj, v);
      mech.krec(wA, 360 / zeby / 4 + 7);   // obrót o różne ułamki zęba
    }
    if (naj > 12) zle('Zęby wchodzą w zęby zębatki LEGO ' + z2 + ' (do ' + Math.round(naj) + ' mm³ wspólnej objętości). Ząb ma mieć kształt i grubość jak w zębatkach z katalogu: moduł 1, wysokość zęba około 2,2 mm, luka między zębami jak w zębatce „zebatka”.');
  }
  return bledy;
}

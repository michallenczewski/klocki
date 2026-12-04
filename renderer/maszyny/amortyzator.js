// Zawieszenie z prawdziwych części LEGO (4.12.2026, zamiast wymyślonego „wahacza ze sprężyną”). Nie jest maszyną:
// spis.js tego pliku nie wczytuje, korzystają z niego pliki maszyn.
//
// Jak w prawdziwych modelach Technic: ramię (zwykła belka) obraca się na jednym kołku (luźno), a amortyzator LEGO
// (6,5 — 731c01 albo 9,5 — 2909c03) łączy ramę z ramieniem. Amortyzator obraca się na swoim kołku, tłoczysko wsuwa się
// w niego, a jego oko jest spięte kołkiem z otworem ramienia — powstaje zamknięta pętla, w której ramię może się
// wychylać tylko o tyle, ile pozwala skok amortyzatora. W jeździe (jazda.js) pętla działa jak sprężyna.
// Amortyzator nie może leżeć w płaszczyźnie ramienia (wchodziłyby w siebie), więc zwykle siedzi na przekładce:
// krótkiej belce przypiętej na sztywno do ramy po tej samej stronie co ramię, o jedną płaszczyznę dalej.
//
//   ramie, otworRamienia — luźna belka i otwór, w który wchodzi oko tłoczyska;
//   rama, otworRamy, strona — otwór ramy (i jego strona), w którym siedzi przekładka (albo sam amortyzator, gdy
//     przekladka = 0); otworPrzekladki — otwór przekładki pod amortyzator; rozmiar — 'r65' albo 'r95';
//   stronaTl, stronaRamienia — strony otworów, którymi spinamy tłoczysko z ramieniem.
// Oddaje { amortyzator, tloczysko, przekladka } albo rzuca błąd (model zostaje taki, jak przed wywołaniem).
import { Mechanika } from '../mechanika.js';

export function amortyzuj({ m }, { ramie, otworRamienia, rama, otworRamy, strona = 1, przekladka = 3, otworPrzekladki = 'otw:1', rozmiar = 'r65', stronaTl = -1, stronaRamienia = 1 }) {
  const stan = m.elementy.map(e => [e, e.kat, e.suw]), dodane = [];
  const cofnij = blad => {
    for (const e of dodane.reverse()) if (m.el(e.id)) m.usun(e.id);
    for (const [e, k, s] of stan) { e.kat = k; if (s === undefined) delete e.suw; else e.suw = s; }
    m.zmiana(); throw new Error('amortyzator: ' + blad);
  };
  let baza = rama, otw = otworRamy, prz = null;
  if (przekladka) {
    const mj = m.miejsca('belka', null, { dl: przekladka }).find(x => x.el === rama && x.z.id === otworRamy && x.strona === strona);
    if (!mj) cofnij(`brak miejsca na przekładkę w ${otworRamy}`);
    prz = m.dodaj('belka', mj, { dl: przekladka }); dodane.push(prz); m.ustawLuz(prz, false); baza = prz; otw = otworPrzekladki;
  }
  const mjA = m.miejsca('amortyzator', null, { rozmiar }).find(x => x.el === baza && x.z.id === otw && x.strona === (przekladka ? 1 : strona));
  if (!mjA) cofnij(`brak miejsca na amortyzator w ${otw}`);
  const am = m.dodaj('amortyzator', mjA, { rozmiar }); dodane.push(am); m.ustawLuz(am, true);
  const mjT = m.miejsca('tloczysko').find(x => x.el === am); if (!mjT) cofnij('brak miejsca na tłoczysko');
  const tl = m.dodaj('tloczysko', mjT); dodane.push(tl);
  const A = m.otworyDoSpiecia(tl).find(x => x.strona === stronaTl), B = m.otworyDoSpiecia(ramie).find(x => x.z.id === otworRamienia && x.strona === stronaRamienia);
  if (!A || !B || !m.spnij(A, B)) cofnij(`nie da się spiąć tłoczyska z ${otworRamienia} ramienia`);
  const mech = new Mechanika(m); mech.przelicz();
  const w = mech.wirnik(tl.id), g = w && w.z ? w.z.skok / 2 : 0;
  if (mech.konflikty.length) cofnij('pętla się nie domyka');
  if (!w || Math.abs(tl.suw || 0) > g - 1) cofnij(`tłoczysko poza skokiem (${Math.round(tl.suw || 0)})`);
  for (const e of [prz, am, tl]) if (e && m.uwagi().has(e.id)) cofnij('amortyzator w coś wchodzi');
  // ramię musi móc się wychylić w obie strony (inaczej amortyzator stoi na dobiciu albo leży w linii ramienia)
  const wr = mech.wirnik(ramie.id), s0 = tl.suw || 0, st = m.elementy.map(e => [e, e.kat, e.suw]);
  const ruch = [3, -6].map(d => { const ok = mech.krec(wr, d); return ok && Math.abs((tl.suw || 0) - s0) > 0.5; });
  for (const [e, k, s] of st) { e.kat = k; if (s === undefined) delete e.suw; else e.suw = s; } m.zmiana();   // z powrotem dokładnie tam, gdzie pętla się domknęła
  if (!ruch[0] || !ruch[1]) cofnij('ramię nie ugina się w obie strony');
  return { amortyzator: am, tloczysko: tl, przekladka: prz };
}

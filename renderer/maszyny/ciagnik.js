// Ciągnik z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
//
// Podwozie: dwie ściany z belek 15, osiem modułów od siebie, spięte osiami. Wszystkie zębatki chodzą tuż za ścianą A
// (i dwie tuż za ścianą B), koła stoją dalej na zewnątrz. Otwory ścian (od przodu):
//   0 — oś podpory: niesie belkę, na której z obu stron stoją cylindry silnika spalinowego, a przed ramą wahliwą
//       przednią oś z dwoma amortyzatorami (zob. niżej)
//   2 — dwa krótkie wały z korbami (każdy w swojej ścianie, kończy się na korbie): korbowody chodzą obok, nie nad osią
//   5 — oś pośrednia, zębatka 24 za ścianą A i za ścianą B
//   9 — oś silnika elektrycznego (zębatka 40); silnik przypięty czołem do ściany A od środka podwozia
//  14 — tylne koła (duże), zębatka 40
// Napęd: silnik → 40 na osi 9 → 40 na tylnej osi (koła) i 24 na osi pośredniej → 24 na wałach korbowych → korby,
// korbowody i tłoki w cylindrach. Tłoki chodzą razem z kołami.
// Zawieszenie (4.12.2026, z prawdziwych części; budowa w os-wahliwa.js): przednia oś to belka 9 w poprzek, przed ramą,
// na jednym kołku (luźno) pod osią podpory; kołysze się na boki, a dwa amortyzatory 6,5 (731c01) od słupków nad nią
// trzymają ją poziomo i pozwalają wychylić się do ok. ±12°. Przednie koła (koła LEGO z oponą) wiszą na łącznikach
// kątowych moduł pod belką, o 16 mm mniejsze od tylnych, więc ciągnik stoi poziomo; toczą się same, jak w ciągniku
// z napędem na tył. Tylna oś z napędem jest sztywna.
import { Mechanika } from '../mechanika.js';
import { osWahliwa } from './os-wahliwa.js';

export const nazwa = 'Ciągnik';
export const rodzaj = 'jezdzi';
// ciągnik z boku: duże tylne koło, małe przednie, maska z cylindrem i rura wydechowa, kabina
export const ikona = [
  ['circle', { cx: 19, cy: 18, r: 6 }], ['circle', { cx: 19, cy: 18, r: 2 }], ['circle', { cx: 6, cy: 21, r: 3 }],
  ['path', { d: 'M3 17v-5h11V5h8v8' }], ['path', { d: 'M7 12V7' }],
];

export const buduj = ({ m, na, naOsi, sciana, strona, spnij, spnijStyk, kNaOsi, naped, wybor }) => {
  // koła: przednie (zwykłe koła LEGO) o 16 mm mniejsze od tylnych z bieżnikiem — ich oś siedzi o dwa moduły niżej
  // (na wahliwej osi), więc ciągnik stoi poziomo. Przednie toczą się same, jak w prawdziwym ciągniku z napędem na tył.
  // Koła LEGO z przodu są też potrzebne jeździe: wahliwa oś musi nieść dość dużą część ciężaru maszyny (zob. os-wahliwa.js).
  const [dT, dP] = wybor([[72, 43], [76, 49], [72, 43]], [72, 43]);
  const oponaT = wybor(['traktorowa', 'traktorowa', 'terenowa'], 'traktorowa');
  const felga = wybor(['dziurki', 'szprychy', 'gwiazda', 'pelna'], 'dziurki');
  const reka = wybor(['korba', 'pokretlo', 'przekladnia'], 'korba');

  // Y świata w połówkach modułu: ściana A w 0, ściana B w 16 (znak ustalamy po zbudowaniu podpory)
  const A = na('belka', null, null, { dl: 15 });
  let zn = 1;
  const Y = h => h * 10 * zn;
  // oś w otworze otw części r, której środek leży w h
  const os = (r, otw, dl, h) => {
    const o = na('os', r, typeof otw === 'number' ? 'otw:' + otw : otw, { dlugosc: dl }), y0 = m.uklad().get(o.id).m[13];
    for (const w of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 9, -9, 10, -10]) {
      m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - Y(h)) < 0.5) return o;
    }
    throw new Error(`oś w otworze ${otw} nie staje środkiem w ${h} (${y0})`);
  };
  const w = (typ, o, h, par, opc) => naOsi(typ, o, kNaOsi(o, Y(h)), par, opc);
  // podpora: tu ustalamy, w którą stronę świata stoi ściana B
  const P = na('os', A, 'otw:0', { dlugosc: 9 });
  m.ustawParametr(P, 'wysun', 8); zn = Math.sign(m.uklad().get(P.id).m[13]) || 1; m.ustawParametr(P, 'wysun', 0);
  const P2 = (m.usun(P.id), os(A, 0, 9, 8));
  const B = sciana('belka', P2, kNaOsi(P2, Y(16)), 'otw:0', { dl: 15 });
  const xA = i => m.wSwiecie(A, m.zaczep(A, 'otw:' + i)).p[0];
  if (Math.abs(m.wSwiecie(B, m.zaczep(B, 'otw:14')).p[0] - xA(14)) > 1) { B.kat = 180; m.zmiana(); }
  if (Math.abs(m.wSwiecie(B, m.zaczep(B, 'otw:14')).p[0] - xA(14)) > 1) throw new Error('ściana B nie stoi równo z A');

  // tylna oś: zębatka 40 za ścianą A, za ścianą B tulejka, koła (szerokość 2) dalej
  const kolo = (d, opona) => ({ srednica: d, szer: 2, opona, felga });
  const tyl = os(A, 14, 16, 8);
  w('zebatka', tyl, -2, { zeby: 40 }); w('tulejka', tyl, 18);
  // oś pośrednia w otworze 5: zębatki 24 za obiema ścianami przenoszą ruch z osi silnika na oba wały korbowe
  const posr = os(A, 5, 11, 8);
  w('zebatka', posr, -2, { zeby: 24 }); w('zebatka', posr, 18, { zeby: 24 });
  // tylne koła; przednie — na wahliwej osi z amortyzatorami przed ramą (zob. os-wahliwa.js): belka kołysze się na kołku
  // pod osią podpory, koła dwa moduły niżej niż tylne
  for (const h of [-5, 21]) w('kolo', tyl, h, kolo(dT, oponaT));
  osWahliwa({ m, naOsi, kNaOsi, spnijStyk }, { os: P2, yS: Y(8), zn: Math.sign(xA(0) - xA(14)), kola: [Y(-5), Y(21)].map(y => [y, { srednica: dP }]), typKola: 'kolo-lego' });
  // oś silnika: zębatka 40 za ścianą A, wnętrze podwozia zostaje na silnik albo korbę
  const osS = os(A, 9, 3, 0); w('zebatka', osS, -2, { zeby: 40 });

  // silnik spalinowy: wały korbowe w otworach 2, cylindry na belce niesionej przez podporę (otwory 1 i 3 nad wałem)
  const sciankaE = sciana('belka', P2, kNaOsi(P2, Y(8)), 'otw:0', { dl: 5 });
  if (Math.abs(m.wSwiecie(sciankaE, m.zaczep(sciankaE, 'otw:2')).p[0] - xA(2)) > 1) { sciankaE.kat = 180; m.zmiana(); }
  if (Math.abs(m.wSwiecie(sciankaE, m.zaczep(sciankaE, 'otw:2')).p[0] - xA(2)) > 1) throw new Error('belka cylindrów nie sięga nad wał');
  const walA = os(A, 2, 3, 0), walB = os(B, 2, 3, 16);
  w('zebatka', walA, -2, { zeby: 24 }); w('zebatka', walB, 18, { zeby: 24 });
  for (const [wal, hk, st] of [[walA, 2, -1], [walB, 14, 1]]) {
    // cylinder przypięty dwoma kołkami do belki po stronie wału; stoi pionowo nad wałem
    let cyl = null;
    for (const otw of ['otw:1', 'otw:3']) {
      const c = m.dodaj('cylinder', strona('cylinder', sciankaE, otw, { skok: 3 }, st * zn), { skok: 3 });
      if (m.elementy.filter(e => e.nalezy === c.id).length >= 2 && m.pudlo(c).max[2] > 60) { cyl = c; break; }
      m.usun(c.id);
    }
    if (!cyl) throw new Error('cylinder nie staje na dwóch kołkach');
    const tl = na('tlok', cyl, 'tor');
    // korba czopem do góry: pętla korba – korbowód – tłok domyka się z tłokiem w cylindrze
    const kr = w('korba', wal, hk, { rodzaj: 'otwor', dl: 2 });
    for (let i = 0; i < 4 && m.wSwiecie(kr, m.zaczep(kr, 'czop')).p[2] < 15; i++) m.obroc(kr);
    const rod = m.dodaj('belka', strona('belka', kr, 'czop', { dl: 3 }, -st * zn), { dl: 3 });
    spnij(rod, 'otw:2', tl, 'sworzen');
  }
  new Mechanika(m).przelicz();

  // napęd: silnik przypięty czołem do ściany A (od środka) albo ręka na tej samej osi
  const idS = osS.id, idA = A.id;
  naped(() => {
    const e = m.silnikNaOs(m.el(idS), { rozmiar: 'sredni', moc: 30 }); if (!e) throw new Error('silnik nie mieści się na osi napędowej');
  }, () => {
    const o = m.el(idS);
    if (reka === 'korba') w('korba', o, 2, { rodzaj: 'raczka', dl: wybor([2, 3], 2) });
    else if (reka === 'pokretlo') w('pokretlo', o, 2, { srednica: wybor([3, 4], 3), uchwyt: wybor(['raczka', 'karby'], 'raczka') });
    else {
      // korba przez przekładnię: korba na osobnej osi (otwór 11) z zębatką 8, która kręci 24 na osi silnika — wolno i mocno
      w('zebatka', o, 2, { zeby: 24 });
      const ok = os(m.el(idA), 11, 3, 2); w('zebatka', ok, 2, { zeby: 8 }); w('korba', ok, 4, { rodzaj: 'raczka', dl: 2 });
    }
  });
};

// Ciągnik z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
//
// Podwozie: dwie ściany z belek 15, osiem modułów od siebie, spięte osiami. Wszystkie zębatki chodzą tuż za ścianą A
// (i dwie tuż za ścianą B), koła stoją dalej na zewnątrz. Otwory ścian (od przodu):
//   0 — oś podpory: niesie belkę, na której z obu stron stoją cylindry silnika spalinowego
//   2 — dwa krótkie wały z korbami (każdy w swojej ścianie, kończy się na korbie): korbowody chodzą obok, nie nad osią
//   5 — oś pośrednia, zębatka 24 za ścianą A i za ścianą B; pod nią, dwa moduły niżej, w nogach dwóch belek T
//       przypiętych od środka do ścian — przednia oś. Przednie koła są o 16 mm mniejsze od tylnych (promień o dwa
//       moduły), więc ciągnik stoi poziomo. Toczą się same, jak w ciągniku z napędem na tył.
//   9 — oś silnika elektrycznego (zębatka 40); silnik przypięty czołem do ściany A od środka podwozia
//  14 — tylne koła (duże), zębatka 40
// Napęd: silnik → 40 na osi 9 → 40 na tylnej osi (koła) i 24 na osi pośredniej → 24 na wałach korbowych → korby,
// korbowody i tłoki w cylindrach. Tłoki chodzą razem z kołami.
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Ciągnik';
export const rodzaj = 'jezdzi';
// ciągnik z boku: duże tylne koło, małe przednie, maska z cylindrem i rura wydechowa, kabina
export const ikona = [
  ['circle', { cx: 19, cy: 18, r: 6 }], ['circle', { cx: 19, cy: 18, r: 2 }], ['circle', { cx: 6, cy: 21, r: 3 }],
  ['path', { d: 'M3 17v-5h11V5h8v8' }], ['path', { d: 'M7 12V7' }],
];

export const buduj = ({ m, na, naOsi, sciana, strona, spnij, kNaOsi, naped, wybor }) => {
  // koła: przednie o 16 mm mniejsze od tylnych — ich oś siedzi o dwa moduły niżej (w nodze belki T), więc ciągnik
  // stoi poziomo. Przednie toczą się same, jak w prawdziwym ciągniku z napędem na tył.
  const [dT, dP] = wybor([[72, 40], [68, 36], [64, 32]], [72, 40]);
  const oponaT = wybor(['traktorowa', 'traktorowa', 'terenowa'], 'traktorowa'), oponaP = oponaT;   // ta sama opona z przodu i z tyłu: bieżnik podnosi oba końce tak samo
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
  // przednia oś dwa moduły niżej: w nogach dwóch belek T przypiętych od środka do ścian (otwory 4–6)
  const belkaT = (sc, znak) => {
    // przypięta kołkami w otworach 4 i 6 (skrajnym otworem, w obu ustawieniach); środkowym przechodzi oś pośrednia
    for (const [otw, d] of [['otw:4', -1], ['otw:6', -1], ['otw:4', 1], ['otw:6', 1]]) {
      const t = m.dodaj('belka-t', strona('belka-t', sc, otw, undefined, znak));
      const dobrze = () => m.elementy.filter(e => e.nalezy === t.id).length >= 2 && m.wSwiecie(t, m.zaczep(t, 'noga:2')).p[2] < -39 && Math.abs(m.wSwiecie(t, m.zaczep(t, 'noga:2')).p[0] - xA(5)) < 1;
      m.zmienOtwor(t, d);
      for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(t);
      if (dobrze()) return t;
      m.usun(t.id);
    }
    throw new Error('belka T nie wisi nogą w dół');
  };
  const T1 = belkaT(A, zn); belkaT(B, -zn);
  const przod = os(T1, 'noga:2', 16, 8);
  for (const h of [-5, 21]) { w('kolo', przod, h, kolo(dP, oponaP)); w('kolo', tyl, h, kolo(dT, oponaT)); }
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

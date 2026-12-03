// Kombajn z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
//
// Podwozie: dwie ściany z belek 15, siedem modułów od siebie, spięte osiami. Zębatki chodzą tuż za ścianą A, koła
// stoją na zewnątrz ścian, a bęben z łopatkami i silnik — w środku, między ścianami. Otwory ścian (od przodu):
//   0     — bęben z łopatkami (przed przednimi kołami, między ścianami)
//   2 / 3 — zębatka pośrednia na krótkiej osi w ścianie A (bęben kręci się w tę samą stronę co koła: łopatki na dole
//           idą do tyłu i zgarniają zboże pod kombajn)
//   5     — przednie koła (duże, napędzane)
//   7 / 8 — oś silnika z zębatką 8; silnik przypięty czołem do ściany A od środka podwozia
//  10–14  — dwie belki L przypięte do ścian (przy A z zewnątrz, przy B od środka); w ich krótkich ramionach, pod
//           otworem 14, jeden albo dwa moduły niżej — oś tylnych kół (małe, toczą się same, jak w prawdziwym
//           kombajnie). Przednie koła są o 16 albo 32 mm większe (promień o moduł albo dwa), więc kombajn stoi poziomo.
// Napęd: silnik → 8 na osi silnika → zębatka przednich kół → zębatka pośrednia → zębatka bębna.
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Kombajn';
export const rodzaj = 'jezdzi';
// kombajn z boku: bęben z łopatkami z przodu, duże przednie koło, małe tylne, kabina i zbiornik
export const ikona = [
  ['circle', { cx: 6, cy: 15, r: 4.5 }], ['path', { d: 'M6 10.5v9M1.5 15h9' }], ['circle', { cx: 13, cy: 20, r: 5 }], ['circle', { cx: 24, cy: 22, r: 2.5 }],
  ['path', { d: 'M10 13V6h7v4h8v8' }],
];

export const buduj = ({ m, na, naOsi, sciana, strona, kNaOsi, naped, wybor }) => {
  // koła: duże przednie i małe tylne; promienie różnią się o cały moduł albo dwa — o tyle niżej siedzi tylna oś
  const [dP, dT] = wybor([[68, 36], [64, 32], [72, 40], [60, 44], [64, 48]], [68, 36]), nizej = (dP - dT) / 16;
  // bęben mieści się nad ziemią: o 20–28 mm mniejszy od przednich kół (łopatki nie zahaczają o ziemię, gdy kombajn się kołysze)
  const dB = wybor([...new Set([Math.max(40, dP - 28), dP - 20])], dP - 20), szerB = wybor([2, 3, 4], 3), lopatki = wybor([6, 8, 10, 12], 8);
  // przełożenie z przednich kół na bęben: [zębatka na osi kół, pośrednia, jej otwór, na bębnie] — bęben 3 razy
  // szybciej, 5/3 razy szybciej albo wolniej (3/5) niż koła
  const [zP, zPo, otwPo, zB] = wybor([[24, 24, 2, 8], [40, 8, 2, 24], [24, 8, 3, 40]], [40, 8, 2, 24]);
  const otwS = zP === 40 ? 8 : 7;   // oś silnika: zębatka 8 zazębia się z zębatką kół
  const opona = wybor(['terenowa', 'traktorowa', 'gladka'], 'terenowa'), felga = wybor(['dziurki', 'szprychy', 'pelna'], 'dziurki');
  // pokrętło mieści się tylko przy osi silnika dalej od przednich kół (otwór 8); korba przez przekładnię siedzi
  // w otworze o dwa dalej, który musi być wolny od kołków belki L (ta przy dwóch modułach zajmuje otwory 10–14)
  const reka = wybor(otwS === 8 ? (nizej === 2 ? ['korba', 'pokretlo'] : ['korba', 'pokretlo', 'przekladnia']) : ['korba', 'przekladnia'], 'korba');

  // Y świata w połówkach modułu: ściana A w 0, ściana B w 14 (znak ustalamy po zbudowaniu pierwszej osi)
  const A = na('belka', null, null, { dl: 15 });
  let zn = 1;
  const Y = h => h * 10 * zn;
  // oś w otworze otw części r, której środek leży w h
  const os = (r, otw, dl, h) => {
    const o = na('os', r, typeof otw === 'number' ? 'otw:' + otw : otw, { dlugosc: dl });
    for (const w of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 9, -9, 10, -10]) {
      m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - Y(h)) < 0.5) return o;
    }
    throw new Error(`oś w otworze ${otw} nie staje środkiem w ${h}`);
  };
  const w = (typ, o, h, par, opc) => naOsi(typ, o, kNaOsi(o, Y(h)), par, opc);
  // oś bębna: tu ustalamy, w którą stronę świata stoi ściana B
  { const o = na('os', A, 'otw:0', { dlugosc: 9 }); m.ustawParametr(o, 'wysun', 6); zn = Math.sign(m.uklad().get(o.id).m[13]) || 1; m.usun(o.id); }
  const osB = os(A, 0, 9, 6);
  const B = sciana('belka', osB, kNaOsi(osB, Y(14)), 'otw:0', { dl: 15 });
  const xA = i => m.wSwiecie(A, m.zaczep(A, 'otw:' + i)).p[0];
  if (Math.abs(m.wSwiecie(B, m.zaczep(B, 'otw:14')).p[0] - xA(14)) > 1) { B.kat = 180; m.zmiana(); }
  if (Math.abs(m.wSwiecie(B, m.zaczep(B, 'otw:14')).p[0] - xA(14)) > 1) throw new Error('ściana B nie stoi równo z A');

  // bęben między ścianami, na środku; zębatka bębna za ścianą A
  w('kolo-lopatkowe', osB, 7, { srednica: dB, szer: szerB, lopatki });
  w('zebatka', osB, -2, { zeby: zB });
  const po = os(A, otwPo, 2, -1); w('zebatka', po, -2, { zeby: zPo });
  // przednie koła (szerokość 3): za ścianą A zębatka, za ścianą B tulejka — koła stoją równo po obu stronach
  const przod = os(A, 5, 16, 7);
  w('zebatka', przod, -2, { zeby: zP }); w('tulejka', przod, 16);
  const kP = { srednica: dP, szer: 3, opona, felga };
  w('kolo', przod, -6, kP); w('kolo', przod, 20, kP);
  // tylne koła (szerokość 2) tuż przy ścianach: toczą się same
  // tylne koła (szerokość 2): ich oś siedzi w krótkich ramionach dwóch belek L przypiętych do ścian
  // (długie ramię w otworach 11–14 albo 10–14, krótkie w dół przy otworze 14). Toczą się same. Ta sama opona co
  // z przodu: bieżnik podnosi oba końce tak samo
  const belkaL = (sc, znak) => {
    const rozm = nizej === 1 ? 'r2x4' : 'r3x5', zid = 'krotkie:' + nizej;
    const t = m.dodaj('belka-l', strona('belka-l', sc, 'otw:14', { rozmiar: rozm }, znak), { rozmiar: rozm });
    const x14 = m.wSwiecie(A, m.zaczep(A, 'otw:14')).p[0];
    const dobrze = () => m.elementy.filter(e => e.nalezy === t.id).length >= 2 && m.wSwiecie(t, m.zaczep(t, zid)).p[2] < -19 * nizej && Math.abs(m.wSwiecie(t, m.zaczep(t, zid)).p[0] - x14) < 1;
    for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(t);
    if (!dobrze()) throw new Error('belka L nie wisi ramieniem w dół');
    return t;
  };
  // przy ścianie B belka L stoi od środka (lustrzane odbicie tej przy A); na zewnątrz B tulejka trzyma koło
  const L1 = belkaL(A, -zn); belkaL(B, -zn);
  const tyl = os(L1, 'krotkie:' + nizej, 16, 7), kT = { srednica: dT, szer: 2, opona, felga };
  w('tulejka', tyl, 16); w('kolo', tyl, -5, kT); w('kolo', tyl, 19, kT);
  // oś silnika: zębatka 8 za ścianą A, wnętrze podwozia zostaje na silnik albo korbę
  const osS = os(A, otwS, 3, 0); w('zebatka', osS, -2, { zeby: 8 });
  new Mechanika(m).przelicz();

  // napęd: silnik przypięty czołem do ściany A (od środka) albo ręka na tej samej osi
  const idS = osS.id, idA = A.id;
  naped(() => {
    const e = m.silnikNaOs(m.el(idS), { rozmiar: 'sredni', moc: 30 }); if (!e) throw new Error('silnik nie mieści się na osi napędowej');
  }, () => {
    const o = m.el(idS);
    if (reka === 'korba') w('korba', o, 2, { rodzaj: 'raczka', dl: 2 });
    else if (reka === 'pokretlo') w('pokretlo', o, 2, { srednica: 3, uchwyt: wybor(['raczka', 'karby'], 'raczka') });
    else {
      // korba przez przekładnię: korba na osobnej osi z zębatką 8, która kręci 24 na osi silnika — wolno i mocno
      w('zebatka', o, 2, { zeby: 24 });
      const ok = os(m.el(idA), otwS + 2, 3, 2); w('zebatka', ok, 2, { zeby: 8 }); w('korba', ok, 4, { rodzaj: 'raczka', dl: 2 });
    }
  });
};

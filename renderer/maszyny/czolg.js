// Czołg z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie, ikona
// i buduj (zob. spis.js).
//
// Podwozie: pojemnik na baterie leży nisko w środku; do jego otworu −3 po obu stronach przypięte są kołkami słupki
// wieżyczki, a do słupków od zewnątrz dwie ściany z belek 15 (y = ±3,5 modułu). Wszystko poniżej w modułach wzdłuż x, licząc od środka
// pojemnika (otwory pojemnika: −3, −1, 1, 3). Czołg jedzie w stronę −x: napęd jest z przodu, jak w wielu prawdziwych
// czołgach, a pojemnik z tyłu. Każda gąsienica ma swój silnik:
//   −8  — przednia oś gąsienicy: zębatka napędowa (od silnika), zębatka łańcucha i koło napędowe
//   −6  — silnik lewej gąsienicy, przypięty czołem do lewej ściany od środka (ciało w poprzek podwozia)
//  −10  — silnik prawej gąsienicy, przypięty czołem do prawej ściany od środka (za lewym)
//   −4  — pionowa belka 3 od zewnątrz ściany: przednie ucho amortyzatora
//   −3  — słupki wieżyczki (kołek pojemnik–słupek–ściana)
//   −2  — koło jezdne (w końcu ramienia)
//    0  — oś obrotu ramienia koła jezdnego (kołek w ścianie od zewnątrz)
//  1…3  — przekładki: belki 3 na kołkach w boku pojemnika, spięte ze ścianami (drugie mocowanie ścian)
//    3  — tylna oś gąsienicy: zębatka łańcucha i koło
// Napęd każdej strony: silnik → mała zębatka za ścianą → duża zębatka na przedniej osi (koło napędowe) → łańcuch →
// tylna oś z kołem.
// Zawieszenie (z prawdziwych części, 4.12.2026): koło jezdne każdej strony siedzi na krótkiej osi w końcu ramienia
// z belki kątowej 4 + 4 (zgiętej jak dźwignia kątowa). Ramię obraca się luźno na jednym kołku w otworze 0 ściany,
// w warstwie zębatek napędu: jego proste ramię idzie poziomo do przodu (koło dwa moduły przed kołkiem), a zgięte
// skośnie w górę do tyłu. Amortyzator 6,5 leży poziomo tuż nad ścianą: przednim uchem na pionowej belce 3 przypiętej
// na sztywno w otworze −4 ściany, okiem tłoczyska w zgiętym ramieniu, dwa moduły od zgięcia. Gdy koło najedzie na
// przeszkodę, ramię obraca się, a zgięte ramię wciska tłoczysko w amortyzator — koło ugina się do góry niezależnie od
// drugiej strony. Jak w prawdziwych czołgach Technic z poziomymi amortyzatorami wzdłuż kadłuba. Koła napędowe
// (przednie i tylne) stoją na sztywnych osiach, jak koło napędowe i napinające w prawdziwym czołgu. Łańcuch idzie na
// zębatkach 24: jego dolny bieg jest na tyle nisko pod osią koła jezdnego, że oś ugiętego ramienia go nie dotyka.
// (Belka pod amortyzator trzyma się jednym kołkiem — w ścianie z jednej belki nie ma nad sobą drugiego otworu; tak samo
// trzyma się przekładka w renderer/maszyny/amortyzator.js.)
// Fizyka jazdy nie zna gąsienic jako podłoża: po ziemi jadą koła (przednie i tylne napędzane, środkowe toczy się samo),
// a łańcuch między zębatkami jest tym, co w prawdziwym czołgu byłoby gąsienicą. Mechanika wiąże wszystkie koła na
// ziemi w jedną grupę, więc w próbie jazdy oba silniki kręcą razem.
// Wieżyczka: dwa słupki z belek cienkich (x = −3), u góry oś w ich krzyżowych otworach, na niej łącznik
// prostopadły, w nim obrotnica, a na obrotnicy belka-lufa skierowana do przodu (−x). Obrotnicę kręci się ręką.
// Obrót w miejscu: w prawdziwym modelu wystarczy jeden silnik przestawić na „Wstecz”. Program tego nie pokaże —
// mechanika wiąże koła na ziemi w jedną grupę, a jazda po torze jest tylko w widoku z boku.

import { amortyzuj } from './amortyzator.js';

export const nazwa = 'Czołg';
export const rodzaj = 'jezdzi';
export const zasilanie = 'bateria';
// czołg z boku: gąsienica, trzy koła, wieżyczka z lufą
export const ikona = [
  ['rect', { x: 3, y: 15, width: 22, height: 8, rx: 4 }], ['circle', { cx: 8, cy: 19, r: 2 }], ['circle', { cx: 14, cy: 19, r: 2 }],
  ['circle', { cx: 20, cy: 19, r: 2 }], ['path', { d: 'M20 15v-4h-8v4M12 12H3' }],
];

const M = 20;

export const buduj = ({ m, na, naOsi, sciana, strona, spnij, silnikNa, celuj, wybor }) => {
  // ---- pomocnicy ----
  const P = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p;
  // otwór części e, którego środek leży w punkcie q świata (moduły)
  const otwor = (e, q) => { const z = m.zaczepy(e).find(z => z.typ === 'okragly' && Math.hypot(...P(e, z.id).map((v, i) => v - q[i] * M)) < 1); if (!z) throw new Error(`${e.typ}: brak otworu w ${q}`); return z.id; };
  // miejsce na osi (połówki modułu) najbliższe punktowi q świata (moduły)
  const kW = (os, q) => { const mo = m.uklad().get(os.id).m; return Math.round(((q[0] * M - mo[12]) * mo[4] + (q[1] * M - mo[13]) * mo[5] + (q[2] * M - mo[14]) * mo[6]) / 10); };
  // oś w otworze zid części r, sięgająca od punktu a do punktu b (moduły, wzdłuż otworu; długość w całych modułach)
  const os = (r, zid, a, b) => {
    const d = Math.hypot(...a.map((v, i) => v - b[i])), L = Math.ceil(d - 1e-6), o = m.dodaj('os', { el: r, z: m.zaczep(r, zid) }, { dlugosc: L });
    m.ustawParametr(o, 'wysun', -kW(o, a.map((v, i) => v + (b[i] - v) * (L / 2) / d))); return o;
  };
  const w = (typ, o, q, par) => naOsi(typ, o, kW(o, q), par);

  // ---- odmiany ----
  // koła: przednia oś i środkowa dzielą 5 modułów (40 mm). Program sprawdza obrócony walec koła zapasem (jego pudełko
  // rośnie przy obrocie), więc koła mają 30–32 mm i gładki albo drobny bieżnik
  const kolo = wybor([
    ['kolo', { srednica: 32, szer: 2, opona: 'terenowa', felga: 'dziurki' }],
    ['kolo', { srednica: 32, szer: 2, opona: 'gladka', felga: 'tarcza' }],
    ['kolo', { srednica: 32, szer: 2, opona: 'balonowa', felga: 'pelna' }],
    ['kolo-lego', { srednica: 30 }],
  ], ['kolo', { srednica: 32, szer: 2, opona: 'terenowa', felga: 'dziurki' }]);
  // przekładnia silnik → tylna oś (rozstaw dwa moduły): 8 na 24 (wolno i mocno) albo 16 na 16
  const [zS, zN] = wybor([[8, 24], [8, 24], [16, 16]], [8, 24]);
  const zL = 24;                                       // zębatki łańcucha: przy 16 dolny bieg łańcucha trafiałby w oś koła jezdnego
  const lufa = wybor([5, 7, 9], 7);
  let Yw = 3.5; const zw = 0.5;                         // ściany: y ≈ ±3,5 (dokładnie: tuż za słupkami); otwory pojemnika i ścian na wysokości 0,5

  // ---- podwozie ----
  const B = na('bateria-aaa', null, null);
  // część typ przypięta kołkiem do otworu zid rodzica r (od strony st), na sztywno, swoim otworem wlasny, obrócona tak,
  // żeby ok() — cztery ćwierćobroty
  const przypnij = (typ, r, zid, st, par, wlasny, ok) => {
    const e = m.dodaj(typ, strona(typ, r, zid, par, st), par);
    e.zaczep = wlasny; m.zmiana(); m.ustawLuz(e, false); m.kolki(e);
    for (let i = 0; i < 4 && !ok(e); i++) { m.obroc(e); m.ustawLuz(e, false); }
    if (!ok(e)) throw new Error(typ + ' nie staje przy ' + r.typ + ' ' + zid);
    return e;
  };
  const bliskoXZ = (e, zid, x, z) => Math.abs(P(e, zid)[0] - x * M) < 1 && Math.abs(P(e, zid)[2] - z * M) < 1;
  // Słupki pod wieżyczkę: belki cienkie z krzyżowymi końcami, przypięte kołkiem do otworu −3 pojemnika, pionowo w
  // szczelinie między pojemnikiem a ścianą. Przekładki: belki 2 w tej samej szczelinie, przypięte do otworów 1 i −1
  // pojemnika. Do tylnej od zewnątrz przypięta jest ściana (otwory ścian od −11 do 3, kołki w otworach 1 i 2), z przednią
  // ściana jest spięta w otworze −2.
  const kolki = e => m.elementy.filter(x => x.nalezy === e.id).map(x => x.zaczepRodzica);
  const sciany = {}, slupki = [];
  for (const st of [1, -1]) {
    slupki.push(przypnij('belka-cienka', B, 'otw:0', st, { dl: 7, konce: 'krzyzowe' }, 'otw:1', e => bliskoXZ(e, 'otw:1', -3, zw) && P(e, 'krzyz:1')[2] > 5 * M));
    const p = przypnij('belka', B, 'otw:2', st, { dl: 2 }, 'otw:0', e => bliskoXZ(e, 'otw:1', 2, zw));
    sciany[st] = przypnij('belka', p, 'otw:1', st, { dl: 15 }, 'otw:13', e => bliskoXZ(e, 'otw:14', 3, zw) && bliskoXZ(e, 'otw:0', -11, zw));
    if (kolki(sciany[st]).length !== 2) throw new Error('ściana nie trzyma się przekładki dwoma kołkami');
  }
  Yw = Math.abs(P(sciany[1], 'otw:0')[1]) / M;
  if (Math.abs(Math.abs(P(sciany[-1], 'otw:0')[1]) / M - Yw) > 0.01) throw new Error('ściany czołgu nie stoją symetrycznie');
  for (const st of [1, -1]) {
    const p = przypnij('belka', B, 'otw:1', st, { dl: 2 }, 'otw:0', e => bliskoXZ(e, 'otw:1', -2, zw));
    spnij(p, 'otw:1', sciany[st], otwor(sciany[st], [-2, st * Yw, zw]));
  }

  // ---- gąsienice ----
  const zebatkiS = {}, zawieszenia = [];
  for (const st of [1, -1]) {
    const W = sciany[st], xs = st > 0 ? -6 : -10;
    const nap = os(W, otwor(W, [-8, st * Yw, zw]), [-8, st * (Yw - 0.5), zw], [-8, st * 8, zw]);
    const tyl = os(W, otwor(W, [3, st * Yw, zw]), [3, st * (Yw - 0.5), zw], [3, st * 8, zw]);
    // oś silnika: wchodzi do środka podwozia w jego wyjście, a za ścianą ma małą zębatkę
    const oS = os(W, otwor(W, [xs, st * Yw, zw]), [xs, st * 2, zw], [xs, st * 5, zw]);
    zebatkiS[st] = w('zebatka', oS, [xs, st * 4.5, zw], { zeby: zS });
    w('zebatka', nap, [-8, st * 4.5, zw], { zeby: zN });
    const ln = w('zebatka', nap, [-8, st * 5.5, zw], { zeby: zL }), lt = w('zebatka', tyl, [3, st * 5.5, zw], { zeby: zL });
    if (!m.dodajPas('lancuch', ln, lt)) throw new Error('łańcuch gąsienicy nie pasuje');
    for (const [o, x] of [[nap, -8], [tyl, 3]]) w(kolo[0], o, [x, st * 7, zw], kolo[1]);
    // koło jezdne na ramieniu z belki kątowej 4 + 4: luźno na kołku w otworze 0 ściany, od zewnątrz; jedno ramię
    // belki poziomo do przodu (koło w jego końcu, dwa moduły przed kołkiem), drugie skośnie w górę do tyłu nad ścianę
    // (w nim amortyzator). Program nie umie odwrócić części na kołku na drugą stronę, więc po drugiej stronie czołgu
    // ramiona belki zamieniają się rolami (belka 4 + 4 jest symetryczna).
    const par = { rozmiar: 'r4_4' }, ram = m.dodaj('belka-katowa', strona('belka-katowa', W, otwor(W, [0, st * Yw, zw]), par, st), par);
    let uk = null;
    for (const [piv, kol, gora] of [['otw:2', 'otw:0', 'skos:2'], ['skos:1', 'skos:3', 'otw:1']]) {
      ram.zaczep = piv; m.zmiana(); m.ustawLuz(ram, true);
      if (celuj(ram, kol, [-2 * M, zw * M]) < 1 && P(ram, gora)[2] > 2 * M) { uk = [kol, gora]; break; }
    }
    if (!uk) throw new Error('ramię koła jezdnego nie staje poziomo');
    zawieszenia.push([ram, st, ...uk]);
  }

  // ---- amortyzatory ----
  // pionowa belka 3 w otworze −4 ściany od zewnątrz, w jej otworze dwa moduły nad ścianą ucho amortyzatora (od strony
  // ściany, więc amortyzator leży tuż nad nią), oko tłoczyska w zgiętym ramieniu; potem oś i koło jezdne
  for (const [ram, st, kol, gora] of zawieszenia) {
    const W = sciany[st];
    const slup = przypnij('belka', W, otwor(W, [-4, st * Yw, zw]), st, { dl: 3 }, 'otw:0', e => bliskoXZ(e, 'otw:2', -4, zw + 2));
    // ramię lekko pochylone (koło 0,8 mm niżej niż koła napędowe): pętla domyka się wtedy w połowie skoku amortyzatora
    celuj(ram, kol, [-2 * M, zw * M - 2]);
    amortyzuj({ m }, { ramie: ram, otworRamienia: gora, rama: slup, otworRamy: 'otw:2', strona: -1, przekladka: 0, rozmiar: 'r65', stronaTl: -1, stronaRamienia: -1 });
    const ok = os(ram, kol, [-2, st * Yw + st * 0.5, zw], [-2, st * 8, zw]);
    w(kolo[0], ok, [-2, st * 7, zw], kolo[1]);
  }

  // ---- wieżyczka ----
  const top = P(slupki[0], 'krzyz:1'), xT = top[0] / M, zT = top[2] / M;
  if (Math.abs(xT + 3) > 0.01 || zT < 5) throw new Error('słupki wieżyczki nie stoją pionowo');
  const oT = os(slupki[0], 'krzyz:1', [xT, 3, zT], [xT, -3, zT]);
  const lacz = w('lacznik-prostopadly', oT, [xT, 0, zT]);
  // otwór łącznika pionowo, moduł przed osią (nad pojemnikiem)
  for (let i = 0; i < 4 && !(Math.abs(P(lacz, 'bok')[0] - (xT + 1) * M) < 1 && Math.abs(P(lacz, 'bok')[2] - zT * M) < 1); i++) m.obroc(lacz);
  if (Math.abs(P(lacz, 'bok')[0] - (xT + 1) * M) > 1) throw new Error('łącznik wieżyczki nie stoi otworem do góry');
  const mjO = m.miejsca('obrotnica', null, { rozmiar: 'mala' }).filter(x => x.el === lacz && x.z.id === 'bok' && x.strona).sort((a, b) => m.wSwiecie(lacz, b.z, b.strona).p[2] - m.wSwiecie(lacz, a.z, a.strona).p[2])[0];
  if (!mjO) throw new Error('brak miejsca na obrotnicę');
  const obr = m.dodaj('obrotnica', mjO, { rozmiar: 'mala' });
  // lufa: belka na dwóch kołkach w otworach obrotnicy, do przodu (−x)
  const sr = P(obr, otworSrodka(m, obr));
  const mjL = m.miejsca('belka', null, { dl: lufa }).filter(x => x.el === obr && x.z.id === otworSrodka(m, obr))[0];
  if (!mjL) throw new Error('brak miejsca na lufę');
  const L = m.dodaj('belka', mjL, { dl: lufa });
  const dobrze = () => kolki(L).length >= 2 && P(L, 'otw:' + (lufa - 1))[0] < sr[0] - (lufa - 2) * M;
  for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(L);
  if (!dobrze()) throw new Error('lufa nie leży do przodu na dwóch kołkach');

  // ---- silniki ----
  const par = { rozmiar: 'sredni', moc: 30 };   // silnik M: dłuższy L nie mieści się między ścianami
  const sil = {};
  for (const st of [1, -1]) {
    const W = sciany[st], xs = st > 0 ? -6 : -10;
    sil[st] = silnikNa(W, otwor(W, [xs, st * Yw, zw]), otwor(W, [xs - 1, st * Yw, zw]), -st, par);
  }
  // Oba silniki mają pchać czołg w tę samą stronę: osie silników leżą w przeciwnych ścianach, więc ten sam kierunek
  // obrotu osi bywa przeciwnym kierunkiem kół. Sprawdzamy na zębatkach przy silnikach i drugi silnik dostaje „Wstecz”.
  const znak = st => { const z = zebatkiS[st], o = m.el(z.rodzic), mo = m.uklad().get(o.id).m; return Math.sign(mo[5]) || 1; };
  if (znak(1) !== znak(-1)) m.ustawParametr(sil[-1], 'bieg', 'tyl');
};

// środkowy otwór obrotnicy (i = j = 3)
function otworSrodka(m, obr) { return m.zaczepy(obr).find(z => z.id === 'gora:3:3') ? 'gora:3:3' : m.zaczepy(obr).filter(z => z.grupa === 'gora')[0].id; }

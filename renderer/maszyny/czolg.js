// Czołg z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie, ikona
// i buduj (zob. spis.js).
//
// Podwozie: pojemnik na baterie leży nisko w środku, przez jego otwór przechodzi oś poprzeczna, a na niej na
// sztywno stoją dwie ściany z belek 15 (y = ±3,5 modułu). Wszystko poniżej w modułach wzdłuż x, licząc od środka
// pojemnika (otwory pojemnika: −3, −1, 1, 3). Czołg jedzie w stronę −x: napęd jest z przodu, jak w wielu prawdziwych
// czołgach, a pojemnik z tyłu. Każda gąsienica ma swój silnik:
//   −8  — przednia oś gąsienicy: zębatka napędowa (od silnika), zębatka łańcucha i koło napędowe
//   −6  — silnik lewej gąsienicy, przypięty czołem do lewej ściany od środka (ciało w poprzek podwozia)
//  −10  — silnik prawej gąsienicy, przypięty czołem do prawej ściany od środka (za lewym)
//   −3  — oś przez pojemnik: koła środkowe po obu stronach (toczą się same) i dwa słupki pod wieżyczkę
//  1…3  — przekładki: belki 3 na kołkach w boku pojemnika, spięte ze ścianami (drugie mocowanie ścian)
//    3  — tylna oś gąsienicy: zębatka łańcucha i koło
// Napęd każdej strony: silnik → mała zębatka za ścianą → duża zębatka na przedniej osi (koło napędowe) → łańcuch →
// tylna oś z kołem.
// Fizyka jazdy nie zna gąsienic jako podłoża: po ziemi jadą koła (przednie i tylne napędzane, środkowe toczy się samo),
// a łańcuch między zębatkami jest tym, co w prawdziwym czołgu byłoby gąsienicą. Mechanika wiąże wszystkie koła na
// ziemi w jedną grupę, więc w próbie jazdy oba silniki kręcą razem.
// Wieżyczka: dwa słupki z belek cienkich na środkowej osi, u góry oś w ich krzyżowych otworach, na niej łącznik
// prostopadły, w nim obrotnica, a na obrotnicy belka-lufa skierowana do przodu (−x). Obrotnicę kręci się ręką.
// Obrót w miejscu: w prawdziwym modelu wystarczy jeden silnik przestawić na „Wstecz”. Program tego nie pokaże —
// mechanika wiąże koła na ziemi w jedną grupę, a jazda po torze jest tylko w widoku z boku.

export const nazwa = 'Czołg';
export const rodzaj = 'jezdzi';
export const zasilanie = 'bateria';
// czołg z boku: gąsienica, trzy koła, wieżyczka z lufą
export const ikona = [
  ['rect', { x: 3, y: 15, width: 22, height: 8, rx: 4 }], ['circle', { cx: 8, cy: 19, r: 2 }], ['circle', { cx: 14, cy: 19, r: 2 }],
  ['circle', { cx: 20, cy: 19, r: 2 }], ['path', { d: 'M20 15v-4h-8v4M12 12H3' }],
];

const M = 20;

export const buduj = ({ m, na, naOsi, sciana, strona, spnij, silnikNa, wybor }) => {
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
  const zL = wybor([16, 24], 24);                       // zębatki łańcucha
  const lufa = wybor([5, 7, 9], 7);
  const Yw = 3.5, zw = 0.5;                             // ściany: y = ±3,5; otwory pojemnika i ścian na wysokości 0,5

  // ---- podwozie ----
  const B = na('bateria-aaa', null, null);
  const T0 = os(B, 'otw:0', [-3, -8, zw], [-3, 8, zw]);
  const sciany = {};
  for (const st of [1, -1]) {
    // ściana nasadzona otworem 8 na oś przez pojemnik (x = −3): otwory od −11 do 3
    const W = sciana('belka', T0, kW(T0, [-3, st * Yw, zw]), 'otw:8', { dl: 15 });
    if (Math.abs(P(W, 'otw:14')[0] - 3 * M) > 1) { W.kat = 180; m.zmiana(); }
    if (Math.abs(P(W, 'otw:14')[0] - 3 * M) > 1 || Math.abs(P(W, 'otw:0')[2] - zw * M) > 1) throw new Error('ściana czołgu nie leży wzdłuż pojemnika');
    sciany[st] = W;
  }
  // przekładki: belka 3 na dwóch kołkach na boku pojemnika (otwory 1 i 3), spięta kołkiem ze ścianą — drugie
  // mocowanie ścian (pierwsze to oś przez pojemnik)
  const kolki = e => m.elementy.filter(x => x.nalezy === e.id).map(x => x.zaczepRodzica);
  for (const st of [1, -1]) {
    const p = m.dodaj('belka', strona('belka', B, 'otw:2', { dl: 3 }, st), { dl: 3 });
    for (let i = 0; i < 4 && !kolki(p).includes('otw:3'); i++) m.obroc(p);
    if (!kolki(p).includes('otw:3')) throw new Error('przekładka nie trzyma się pojemnika');
    spnij(p, otwor(p, [1, st * 2.5, zw]), sciany[st], otwor(sciany[st], [1, st * Yw, zw]));
  }

  // ---- gąsienice ----
  const zebatkiS = {};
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
    for (const [o, x] of [[nap, -8], [T0, -3], [tyl, 3]]) w(kolo[0], o, [x, st * 7, zw], kolo[1]);
  }

  // ---- wieżyczka ----
  // słupki: belki cienkie z krzyżowymi końcami na osi środkowej, na sztywno, pionowo w szczelinie między pojemnikiem a ścianą
  const slupki = [1, -1].map(st => {
    const s = sciana('belka-cienka', T0, kW(T0, [-3, st * 2.5, zw]), 'otw:1', { dl: 7, konce: 'krzyzowe' });
    let naj = -Infinity, k0 = 0; for (const k of [0, 90, 180, 270]) { s.kat = k; m.zmiana(); const z = P(s, 'krzyz:1')[2]; if (z > naj) { naj = z; k0 = k; } }
    s.kat = k0; m.zmiana(); return s;
  });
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

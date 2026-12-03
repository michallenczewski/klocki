// Wiatrak z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
//
// Wieża to rama Technic postawiona pionowo na belce-podstawie (dwa kołki), w płaszczyźnie y = 1. Przed nią (y = −1)
// biegnie pionowa oś: dołem siedzi w łączniku potrójnym na podstawie, wyżej w drugim łączniku na poprzecznej belce.
// Napęd: silnik z tyłu wieży (na poprzecznej belce, y = 2) kręci poziomą oś; ta przez parę zębatek stożkowych kręci osią
// pionową, a ta u góry przez drugą parę — poziomą osią śmigła, która przechodzi przez ramę nad końcem osi pionowej
// i niesie śmigło z przodu wieży. Śmigło to belki przypięte dwoma kołkami do belek na oś.
// Odmiany: wysokość wieży (rama 5 × 11, szersza 7 × 11, albo wysoka z drugą ramą), dwie albo cztery łopaty i ich
// długość, zębatki stożkowe 12 albo 20 zębów w obu parach (przełożenie), napęd ręczny.

export const nazwa = 'Wiatrak';
export const rodzaj = 'pracuje';
// wieża zwężająca się ku górze, cztery łopaty śmigła na piaście
export const ikona = [['path', { d: 'M11 26l1.5-15h3L17 26z' }], ['path', { d: 'M8 26h12' }], ['circle', { cx: 14, cy: 9, r: 1.5 }],
  ['path', { d: 'M14 7.5V1.5M15.5 9h6M14 10.5v6M12.5 9h-6' }], ['path', { d: 'M14 1.5l2.5 1M21.5 9l-1 2.5M14 16.5l-2.5-1M6.5 9l1-2.5' }]];

const M = 20;
// odległość środka zębatki stożkowej od punktu przecięcia osi, gdy zazębia się z zębatką o z zębach (w modułach)
const STOZEK = z => (z + 4) / 2 * 2.5 / M;

export const buduj = ({ m, na, naOsi, strona, naped, wybor, spnijStyk }) => {
  // ---- pomocnicy ----
  const kolki = e => m.elementy.filter(x => x.nalezy === e.id).map(x => x.zaczepRodzica);
  const P = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p;
  // otwór części e, którego środek leży w punkcie q świata (moduły)
  const otwor = (e, q) => { const z = m.zaczepy(e).find(z => z.typ === 'okragly' && Math.hypot(...P(e, z.id).map((v, i) => v - q[i] * M)) < 1); if (!z) throw new Error(`${e.typ}: brak otworu w ${q}`); return z.id; };
  // część przypięta dwoma kołkami do otworów rodzica w punktach q1 i q2, po stronie st (wzdłuż Y świata)
  // (ok: zamiast drugiego otworu — warunek, który ma spełniać ustawienie na dwóch kołkach)
  const dwa = (typ, r, q1, q2, par, st, ok) => {
    const z1 = otwor(r, q1), z2 = q2 && otwor(r, q2), e = m.dodaj(typ, strona(typ, r, z1, par, st), par);
    const dobrze = () => (z2 ? kolki(e).includes(z2) : kolki(e).length === 2 && ok(e));
    for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(e);
    if (!dobrze()) throw new Error(`${typ} nie trzyma się na dwóch kołkach przy ${q1}`);
    return e;
  };
  // miejsce na osi (połówki modułu) najbliższe punktowi q świata (moduły)
  const kW = (os, q) => { const mo = m.uklad().get(os.id).m; return Math.round(((q[0] * M - mo[12]) * mo[4] + (q[1] * M - mo[13]) * mo[5] + (q[2] * M - mo[14]) * mo[6]) / 10); };
  // oś w otworze zid części r, sięgająca od punktu a do punktu b (moduły; wzdłuż otworu); długość w górę do całych modułów
  const os = (r, zid, a, b) => {
    const L = Math.ceil(Math.hypot(...a.map((v, i) => v - b[i])) - 1e-6), o = m.dodaj('os', { el: r, z: m.zaczep(r, zid) }, { dlugosc: L });
    const d = Math.hypot(...a.map((v, i) => v - b[i])), sr = a.map((v, i) => v + (b[i] - v) * (L / 2) / d);
    m.ustawParametr(o, 'wysun', -kW(o, sr)); return o;
  };
  // zębatka stożkowa w punkcie q, zębami do punktu x (przecięcia osi)
  const stozek = (o, q, zeby, x) => {
    const e = naOsi('zebatka-stozkowa', o, kW(o, q), { zeby }), mo = m.uklad().get(e.id).m;
    if ((x[0] * M - mo[12]) * mo[4] + (x[1] * M - mo[13]) * mo[5] + (x[2] * M - mo[14]) * mo[6] < 0) { e.lustro = !e.lustro; m.zmiana(); }
    return e;
  };
  // łopata: belka dl przypięta dwoma kołkami do belki na oś (otwory 1 i 2), środkiem na osi śmigła; st — strona
  const lopata = (hub, dl, st) => {
    const e = m.dodaj('belka', strona('belka', hub, 'otw:1', { dl }, st), { dl }), c = (dl - 1) / 2;
    for (let i = 0; i < c + 1; i++) m.zmienOtwor(e, 1);
    const o = P(hub, 'piasta'), dobrze = () => { const q = P(e, 'otw:' + c); return kolki(e).includes('otw:2') && Math.hypot(q[0] - o[0], q[2] - o[2]) < 1; };
    for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(e);
    if (!dobrze()) throw new Error('łopata nie siedzi środkiem na osi');
    return e;
  };

  // ---- odmiany ----
  const wieza = wybor(['r5x11', 'r5x11', 'r7x11', 'wysoka'], 'r5x11');
  const lopaty = wybor([2, 4, 4], 4), dlL = wybor([9, 11, 13], 11);
  const zDol = wybor([[12, 12], [12, 20], [20, 12]], [12, 12]);    // [na osi pionowej, na osi od silnika]
  const zGora = wybor([[12, 12], [12, 20], [20, 12]], [12, 12]);   // [na osi pionowej, na osi śmigła]
  const reka = wybor(['korba', 'pokretlo', 'przekladnia', 'przekladnia'], 'korba');
  const kol = wieza === 'r7x11' ? 3 : 2;          // słupy ramy: x = ±kol
  const hIn = 2, hR = wieza === 'wysoka' ? 12 : 8, hL = 5;   // wysokość osi od silnika, osi śmigła, drugiego łącznika
  const T = 2 * kol + 1;                          // belka poprzeczna od słupa do słupa

  // ---- wieża ----
  const XS = 5, DS = 11;                                // stopy: w x = ±XS, belki długości DS w poprzek
  const A = na('belka', null, null, { dl: 2 * XS + 3 });
  // Stopy w poprzek: na każdym końcu podstawy dwa łączniki potrójne (z przodu i z tyłu, każdy na dwóch kołkach),
  // a w ich pionowych otworach płasko leżąca belka wzdłuż y — jednym kołkiem w przednim łączniku i drugim (spięcie)
  // w tylnym, więc trzyma się na sztywno. Wieża stoi na czterech końcach dwóch stóp.
  for (const x of [-XS, XS]) {
    const Lp = dwa('lacznik-trzy', A, [x - 1, 0, 0], [x + 1, 0, 0], {}, -1), Lt = dwa('lacznik-trzy', A, [x - 1, 0, 0], [x + 1, 0, 0], {}, 1);
    const mj = m.miejsca('belka', null, { dl: DS }).filter(q => q.el === Lp && q.z.id === 'bok' && q.strona).sort((a, b) => m.wSwiecie(Lp, a.z, a.strona).p[2] - m.wSwiecie(Lp, b.z, b.strona).p[2])[0];
    if (!mj) throw new Error('brak miejsca na stopę');
    const F = m.dodaj('belka', mj, { dl: DS }), c = (DS - 1) / 2;
    for (let i = 0; i < c - 1; i++) m.zmienOtwor(F, 1);
    m.ustawLuz(F, false);
    const dobrze = () => { const q = P(F, 'otw:' + (c + 1)); return Math.hypot(q[0] - x * M, q[1] - M) < 1; };
    for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(F);
    if (!dobrze()) throw new Error('stopa nie leży w poprzek');
    spnijStyk(F, 'otw:' + (c + 1), Lt, 'bok');
  }
  const R1 = dwa('rama', A, [kol, 0, 0], [-kol, 0, 0], { rozmiar: wieza === 'r7x11' ? 'r7x11' : 'r5x11' }, 1);
  if (m.pudlo(R1).max[2] < 9 * M) throw new Error('rama nie stoi pionowo');
  // rama, w której siedzi oś śmigła, i jej płaszczyzna
  let RR = R1, yR = 1;
  if (wieza === 'wysoka') {
    // druga rama 5 × 7 z tyłu pierwszej zachodzi na nią trzema rzędami otworów: stoi od 8 do 14
    RR = dwa('rama', R1, [kol, 1, 8], null, { rozmiar: 'r5x7' }, 1, e => { const b = m.pudlo(e); return Math.abs(b.min[0] + b.max[0]) < 1 && b.max[2] > 13.5 * M; }); yR = 2;
  }
  // oś pionowa: łącznik potrójny na podstawie i drugi na belce poprzecznej (przed ramą)
  const L1 = dwa('lacznik-trzy', A, [-1, 0, 0], [1, 0, 0], {}, -1);
  const T2 = dwa('belka', R1, [-kol, 1, hL], [kol, 1, hL], { dl: T }, -1);
  dwa('lacznik-trzy', T2, [-1, 0, hL], [1, 0, hL], {}, -1);
  const S = os(L1, 'bok', [0, -1, -0.5], [0, -1, hR - 0.5]);
  // oś od silnika: w belce poprzecznej z tyłu ramy
  const Tin = dwa('belka', R1, [-kol, 1, hIn], [kol, 1, hIn], { dl: T }, 1);
  const yWe = -1 + STOZEK(zDol[0]), we = os(Tin, otwor(Tin, [0, 2, hIn]), [0, -0.5, hIn], [0, 3.5, hIn]);   // koniec z tyłu wypada w wyjściu silnika
  stozek(S, [0, -1, hIn + STOZEK(zDol[1])], zDol[0], [0, -1, hIn]);
  stozek(we, [0, yWe, hIn], zDol[1], [0, -1, hIn]);
  // oś śmigła: w dwóch belkach poprzecznych (z przodu i z tyłu ramy), nad końcem osi pionowej
  const Tr = dwa('belka', RR, [-kol, yR, hR], [kol, yR, hR], { dl: T }, 1);
  dwa('belka', RR, [-kol, yR, hR], [kol, yR, hR], { dl: T }, -1);
  const yS = -1 - STOZEK(zGora[0]), yH = yS - 1, przod = yH - (lopaty === 4 ? 2.5 : 0.5);
  const wir = os(Tr, otwor(Tr, [0, yR + 1, hR]), [0, przod, hR], [0, yR + 1.5, hR]);
  stozek(S, [0, -1, hR - STOZEK(zGora[1])], zGora[0], [0, -1, hR]);
  stozek(wir, [0, yS, hR], zGora[1], [0, -1, hR]);
  // śmigło: belka na oś z łopatą przed nią; cztery łopaty — druga para ćwierć obrotu dalej
  const hub = naOsi('belka-z-osia', wir, kW(wir, [0, yH, hR]), { dl: 3 });
  lopata(hub, dlL, -1);
  if (lopaty === 4) { const hub2 = naOsi('belka-z-osia', wir, kW(wir, [0, yH - 2, hR]), { dl: 3 }); m.obroc(hub2); lopata(hub2, dlL, -1); }

  // ---- napęd ----
  const idWe = we.id, idR1 = R1.id;
  naped(() => {
    if (!m.silnikNaOs(m.el(idWe), { rozmiar: 'sredni', moc: 30 })) throw new Error('silnik nie mieści się na osi napędowej');
  }, () => {
    const o = m.el(idWe), tyl = k => -m.wSwiecie(o, m.zaczep(o, 'poz:' + k)).p[1];   // im mniej, tym dalej z tyłu
    const naKoncu = (typ, par) => { const l = m.miejsca(typ, null, par).filter(x => x.el.id === idWe).sort((a, b) => tyl(a.z.k) - tyl(b.z.k)); if (!l.length) throw new Error(typ + ' nie mieści się na osi'); return naOsi(typ, o, l[0].z.k, par); };
    if (reka === 'korba') naKoncu('korba', { rodzaj: 'raczka', dl: 2 });
    else if (reka === 'pokretlo') naKoncu('pokretlo', { srednica: wybor([3, 4], 4), uchwyt: wybor(['raczka', 'karby'], 'raczka') });
    else {
      // korba przez przekładnię: zębatka 8 na osi korby (dwa moduły wyżej) kręci zębatką 24 na osi od silnika
      const R = m.el(idR1), Tk = dwa('belka', R, [-kol, 1, hIn + 2], [kol, 1, hIn + 2], { dl: T }, 1);
      const ok = os(Tk, otwor(Tk, [0, 2, hIn + 2]), [0, 1.5, hIn + 2], [0, 4.5, hIn + 2]);
      naOsi('zebatka', o, kW(o, [0, 3, hIn]), { zeby: 24 });
      naOsi('zebatka', ok, kW(ok, [0, 3, hIn + 2]), { zeby: 8 });
      naOsi('korba', ok, kW(ok, [0, 4, hIn + 2]), { rodzaj: 'raczka', dl: wybor([2, 3, 4], 3) });
    }
  });
};

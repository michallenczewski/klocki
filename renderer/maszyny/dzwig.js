// Dźwig z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
//
// Wieża to rama Technic postawiona pionowo na belce-podstawie (dwa kołki), w płaszczyźnie y = 1. Przed nią (y = −1)
// biegnie pionowa oś obrotu: dołem siedzi w łączniku potrójnym na podstawie, u góry w drugim łączniku pod szczytem
// wieży. Na jej końcu, nad wieżą, leży belka na oś, a na niej dwoma kołkami wysięgnik z hakiem.
// Napęd: silnik z tyłu wieży (przypięty do słupa ramy) kręci poziomą osią przez słup; na jej przednim końcu ślimak
// kręci zębatką na osi obrotu — wolno i mocno, jak w prawdziwym żurawiu. Ręcznie: korba, pokrętło albo korba przez
// parę zębatek.
// Odmiany: wysokość wieży (rama 5 × 11 albo wysoka z drugą ramą), wysokość
// przekładni, długość ślimaka, długość wysięgnika i haka, napęd ręczny.

export const nazwa = 'Dźwig';
export const rodzaj = 'pracuje';
// wieża z kratownicy, wysięgnik w bok, lina z hakiem
export const ikona = [['path', { d: 'M7 26V7h4v19' }], ['path', { d: 'M7 12l4 4M11 16l-4 4M7 20l4 4' }], ['path', { d: 'M3 7h23' }],
  ['path', { d: 'M9 3L3 7M9 3l14 4' }], ['path', { d: 'M22 7v9' }], ['path', { d: 'M22 16a2 2 0 1 1-2 2' }], ['path', { d: 'M3 26h12' }]];

const M = 20;

export const buduj = ({ m, na, naOsi, strona, naped, wybor, spnijStyk }) => {
  // ---- pomocnicy ----
  const kolki = e => m.elementy.filter(x => x.nalezy === e.id).map(x => x.zaczepRodzica);
  const P = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p;
  // otwór części e, którego środek leży w punkcie q świata (moduły)
  const otwor = (e, q) => { const z = m.zaczepy(e).find(z => z.typ === 'okragly' && Math.hypot(...P(e, z.id).map((v, i) => v - q[i] * M)) < 1); if (!z) throw new Error(`${e.typ}: brak otworu w ${q}`); return z.id; };
  // część przypięta dwoma kołkami do otworów rodzica w punktach q1 i q2 (moduły); mj — miejsce pierwszego kołka
  const dwaW = (typ, r, mj, q2, par) => {
    const z2 = otwor(r, q2), e = m.dodaj(typ, mj, par);
    for (let i = 0; i < 4 && !kolki(e).includes(z2); i++) m.obroc(e);
    if (!kolki(e).includes(z2)) throw new Error(`${typ} nie trafia kołkiem w ${q2}`);
    return e;
  };
  // … po stronie st wzdłuż Y świata
  const dwa = (typ, r, q1, q2, par, st) => dwaW(typ, r, strona(typ, r, otwor(r, q1), par, st), q2, par);
  // … po stronie st wzdłuż Z świata (część leżąca płasko)
  const dwaZ = (typ, r, q1, q2, par, st) => {
    const z1 = otwor(r, q1), mj = m.miejsca(typ, null, par).filter(x => x.el === r && x.z.id === z1 && x.strona).sort((a, b) => (m.wSwiecie(r, b.z, b.strona).p[2] - m.wSwiecie(r, a.z, a.strona).p[2]) * st)[0];
    if (!mj) throw new Error(`brak wolnej strony ${z1} dla ${typ}`);
    return dwaW(typ, r, mj, q2, par);
  };
  // miejsce na osi (połówki modułu) najbliższe punktowi q świata (moduły)
  const kW = (os, q) => { const mo = m.uklad().get(os.id).m; return Math.round(((q[0] * M - mo[12]) * mo[4] + (q[1] * M - mo[13]) * mo[5] + (q[2] * M - mo[14]) * mo[6]) / 10); };
  // oś w otworze zid części r, sięgająca od punktu a do punktu b (moduły, wzdłuż otworu; długość w całych modułach)
  const os = (r, zid, a, b) => {
    const d = Math.hypot(...a.map((v, i) => v - b[i])), L = Math.ceil(d - 1e-6), o = m.dodaj('os', { el: r, z: m.zaczep(r, zid) }, { dlugosc: L });
    m.ustawParametr(o, 'wysun', -kW(o, a.map((v, i) => v + (b[i] - v) * (L / 2) / d))); return o;
  };

  // ---- odmiany ----
  const wieza = wybor(['r5x11', 'r5x11', 'wysoka'], 'r5x11');
  // Słupy ramy stoją w x = ±kol, ślimak przy słupie x = kol, dwa moduły od osi obrotu: zazębia się z zębatką 24.
  // (Rama 7 × 11 ze ślimakiem przy zębatce 40 odpada: wierzchołki zębów tej zębatki mijają oś ślimaka o włos.)
  const kol = 2;
  const zW = wybor([2, 3, 4], 2);                      // wysokość ślimaka
  const dlS = wybor([1, 2], 2);                        // ślimak krótki albo długi
  const dlW = wybor([11, 13, 15], 13), tyl = wybor([2, 3], 3);   // wysięgnik: długość i ile otworów za osią
  const H = wieza === 'wysoka' ? 14 : 10;              // szczyt wieży
  // lina z hakiem: hak w całym obrocie przechodzi nad silnikiem i korbą z tyłu wieży (sięgają do wysokości 6,5)
  const dlH = wybor(H > 10 ? [3, 5] : [2, 3], 3);
  const reka = wybor(zW <= 3 ? ['korba', 'pokretlo', 'przekladnia', 'przekladnia'] : ['korba', 'pokretlo'], 'korba');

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
  const R1 = dwa('rama', A, [kol, 0, 0], [-kol, 0, 0], { rozmiar: 'r5x11' }, 1);
  if (m.pudlo(R1).max[2] < 9 * M) throw new Error('rama nie stoi pionowo');
  // oś obrotu: łącznik potrójny na podstawie i drugi pod szczytem wieży (y = −1)
  const L1 = dwa('lacznik-trzy', A, [-1, 0, 0], [1, 0, 0], {}, -1);
  let Ls = L1;                                          // łącznik, w którym siedzi oś obrotu
  if (wieza === 'wysoka') {
    // druga rama 5 × 7 przed pierwszą (y = 0), zachodzi na nią trzema rzędami otworów; łącznik na jej szczycie
    let RR = null;
    const stoi = () => { const b = m.pudlo(RR); return kolki(RR).length === 2 && Math.abs(b.min[0] + b.max[0]) < 1 && b.max[2] > 13.5 * M; };
    for (const x of [kol, -kol]) {
      RR = m.dodaj('rama', strona('rama', R1, otwor(R1, [x, 1, 8]), { rozmiar: 'r5x7' }, -1), { rozmiar: 'r5x7' });
      for (let i = 0; i < 4 && !stoi(); i++) m.obroc(RR);
      if (stoi()) break; m.usun(RR.id);
    }
    if (!stoi()) throw new Error('górna rama nie stoi w górę');
    dwa('lacznik-trzy', RR, [-1, 0, H], [1, 0, H], {}, -1);
    // długa oś obrotu ma trzeci łącznik w połowie wysokości, na poprzecznej belce (w nim siedzi)
    const T2 = dwa('belka', R1, [-kol, 1, 6], [kol, 1, 6], { dl: 2 * kol + 1 }, -1);
    Ls = dwa('lacznik-trzy', T2, [-1, 0, 6], [1, 0, 6], {}, -1);
  } else {
    const T = dwa('belka', R1, [-1, 1, H], [1, 1, H], { dl: 3 }, -1);
    dwa('lacznik-trzy', T, [-1, 0, H], [1, 0, H], {}, -1);
  }
  // ślimak na osi przez słup ramy, zębatka na osi obrotu tuż nad podstawą. Oś ślimaka powstaje przed osią obrotu:
  // w maszynie bez korby pierwsza oś zespołu jest tą, którą kręci się całością (osi obrotu nie da się kręcić — ślimak hamuje).
  const yS = dlS === 1 ? -1 : -1.5;                    // długi ślimak wysunięty o pół modułu do przodu (zęby i tak sięgają)
  const sl = os(R1, otwor(R1, [kol, 1, zW]), [kol, yS - dlS / 2, zW], [kol, 2.5, zW]);   // koniec z tyłu wypada w wyjściu silnika
  naOsi('slimak', sl, kW(sl, [kol, yS, zW]), { dl: dlS });
  const S = os(Ls, 'bok', [0, -1, -0.5], [0, -1, H + 1.5]);
  naOsi('zebatka', S, kW(S, [0, -1, zW]), { zeby: 24 });
  // wysięgnik: belka na oś nad wieżą, na niej dwoma kołkami długa belka (tyl otworów za osią), pod jej końcem hak
  const hub = naOsi('belka-z-osia', S, kW(S, [0, -1, H + 1]), { dl: 3 });
  for (let i = 0; i < 4 && P(hub, 'otw:2')[0] < 1.5 * M; i++) m.obroc(hub);   // belka na oś w stronę +x
  const W = dwaZ('belka', hub, [1, -1, H + 1], [2, -1, H + 1], { dl: dlW }, 1);
  for (let i = 0; i < 2 * dlW && Math.abs(P(W, 'otw:0')[0] + tyl * M) > 1; i++) {   // przesuwamy belkę po otworach, aż tyl otworów jest za osią
    if (!m.zmienOtwor(W, P(W, 'otw:0')[0] < -tyl * M ? -1 : 1)) break;
    for (let j = 0; j < 4 && !(kolki(W).length === 2 && P(W, 'otw:1')[0] > P(W, 'otw:0')[0]); j++) m.obroc(W);
  }
  if (Math.abs(P(W, 'otw:0')[0] + tyl * M) > 1 || kolki(W).length !== 2) throw new Error('wysięgnik nie leży na belce na oś');
  const xK = dlW - 1 - tyl;                            // koniec wysięgnika
  // przeciwwaga: dwie belki 3 jedna na drugiej, na dwóch kołkach na krótkim końcu wysięgnika (za osią obrotu)
  { const c1 = dwaZ('belka', W, [-tyl, -1, H + 2], [2 - tyl, -1, H + 2], { dl: 3 }, 1); dwaZ('belka', c1, [-tyl, -1, H + 3], [2 - tyl, -1, H + 3], { dl: 3 }, 1); }
  const Lh = dwaZ('lacznik-trzy', W, [xK, -1, H + 2], [xK - 2, -1, H + 2], {}, -1);
  // lina: belka zwisająca z bocznego otworu łącznika, trzymana na sztywno
  const lina = m.dodaj('belka', m.miejsca('belka', null, { dl: dlH }).filter(x => x.el === Lh && x.z.id === 'bok' && x.strona)[0], { dl: dlH });
  m.ustawLuz(lina, false);
  for (let i = 0; i < 4 && P(lina, 'otw:' + (dlH - 1))[2] > (H + 1 - dlH + 1.5) * M; i++) m.obroc(lina);
  if (P(lina, 'otw:' + (dlH - 1))[2] > (H + 1 - dlH + 1.5) * M) throw new Error('lina nie zwisa');
  m.dodaj('chwytak', m.miejsca('chwytak', null, { rodzaj: 'hak', dl: 2 }).filter(x => x.el === lina && x.z.id === 'otw:' + (dlH - 2))[0], { rodzaj: 'hak', dl: 2 });

  // ---- napęd ----
  const idSl = sl.id, idR1 = R1.id;
  naped(() => {
    if (!m.silnikNaOs(m.el(idSl), { rozmiar: 'sredni', moc: 30 })) throw new Error('silnik nie mieści się na osi ślimaka');
  }, () => {
    const o = m.el(idSl), wTyl = k => -m.wSwiecie(o, m.zaczep(o, 'poz:' + k)).p[1];   // im mniej, tym dalej z tyłu
    const naKoncu = (typ, par) => { const l = m.miejsca(typ, null, par).filter(x => x.el.id === idSl).sort((a, b) => wTyl(a.z.k) - wTyl(b.z.k)); if (!l.length) throw new Error(typ + ' nie mieści się na osi'); return naOsi(typ, o, l[0].z.k, par); };
    if (reka === 'korba') naKoncu('korba', { rodzaj: 'raczka', dl: wybor([2, 3, 4].filter(d => d <= zW), 2) });   // ramię korby nie sięga do stołu
    else if (reka === 'pokretlo') naKoncu('pokretlo', { srednica: wybor([3, 4, 5].filter(d => d <= 2 * zW - 1), 3), uchwyt: wybor(['raczka', 'karby'], 'raczka') });
    else {
      // korba przez przekładnię: zębatka 8 na osi korby (w słupie dwa otwory wyżej) kręci zębatką 24 na osi ślimaka
      const R = m.el(idR1), ok = os(R, otwor(R, [kol, 1, zW + 2]), [kol, 0.5, zW + 2], [kol, 3.5, zW + 2]);
      naOsi('zebatka', o, kW(o, [kol, 2, zW]), { zeby: 24 });
      naOsi('zebatka', ok, kW(ok, [kol, 2, zW + 2]), { zeby: 8 });
      naOsi('korba', ok, kW(ok, [kol, 3, zW + 2]), { rodzaj: 'raczka', dl: wybor([2, 3].filter(d => d <= 5 - zW), 2) });
    }
  });
};

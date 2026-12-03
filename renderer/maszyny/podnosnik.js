// Maszyna z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Podnośnik';
export const rodzaj = 'pracuje';
// platforma na nożycach (dwa krzyże jeden nad drugim), rama na dole, strzałka w górę
export const ikona = [['path', { d: 'M6 9h16M4 25h20' }], ['path', { d: 'M8 25l12-8M20 25L8 17M8 17l12-8M20 17L8 9' }], ['path', { d: 'M25 7V2M23 4l2-2 2 2' }]];

// Mechanizm korbowo-wahaczowy między ramami (wymiary w modułach): korba 1, łącznik 4, wahacz 3, osie korby i wahacza
// 5 otworów od siebie. Policzone: korba obraca się w kółko, łącznik nie przechodzi nad osią wahacza (kąt przenoszenia
// 68°–117°), wahacz nie trafia w korbę. Dolna belka nożyc stoi na osi wahacza naprzeciw niego, więc chodzi między 34°
// a 73° nad poziomem — nożyce rosną i maleją, a platforma jeździ w górę i w dół.
const KR = 1, LACZ = 4, WAH = 3, ROZSTAW = 5, KAT = [34, 73];

export const buduj = ({ m, na, naOsi, sciana, celuj, przeciecie, xz, spnijStyk, naped, r }) => {
  const s = r ? r.z([4, 4, 5]) : 4;                      // pół belki nożyc w modułach (belki 9 albo 11)
  const pietra = r ? r.z(s === 4 ? [1, 2, 3] : [1, 2]) : 2;
  const RHO = r ? r.z([6, 8]) : 6;                      // dźwignie prawego dołu i lewej góry (belki 7 albo 9)
  const reka = r ? r.z(['korba', 'pokretlo', 'przekladnia']) : 'korba';
  const dlKorby = r ? r.int(2, 4) : 2, pokretlo = { srednica: r ? r.int(3, 5) : 4, uchwyt: r ? r.z(['raczka', 'karby']) : 'raczka' };

  // Dwie ramy 5 × 11: ściana A w płaszczyźnie 0, ściana B w 8 (połówki modułu wzdłuż osi). Górny rząd otworów: oś napędowa
  // (1), oś korby (3), oś wahacza (8). Między ramami: zębatki (2), korba i wahacz (4), łącznik (6). Za ramą B: dźwignia
  // prawego dołu (10), belki nożyc „w lewo” (12), belki „w prawo” (14), łącznik dolnej belki z osią wahacza (16).
  // Na górze platforma (rama 5 × 11) w płaszczyźnie 16 i górna dźwignia w 14.
  const pNap = 1, pKor = 3, pWah = pKor + ROZSTAW;
  const A = na('rama', null, null, { rozmiar: 'r5x11' });
  const os = (i, dl, c) => { const o = na('os', A, 'bok:' + i + ':1', { dlugosc: dl }); m.ustawParametr(o, 'wysun', -c); return o; };
  const k = (o, h) => m.wolneNaOsi(o, 1).find(x => Math.abs(m.wSwiecie(o, m.zaczep(o, 'poz:' + x)).p[1] - h * 10) < 1);
  const wsun = (typ, o, h, par) => {
    const w = m.naOsi(typ, par ? m.poprawione(m.czesc({ typ }), par) : undefined) || 1;
    const x = m.wolneNaOsi(o, w).find(q => Math.abs(m.wSwiecie(o, m.zaczep(o, 'poz:' + q)).p[1] - h * 10) < 1);
    if (x === undefined) throw new Error(`brak miejsca dla ${typ} w płaszczyźnie ${h}`);
    return naOsi(typ, o, x, par);
  };
  // część przypięta jednym kołkiem do otworu zid rodzica, po stronie płaszczyzny h; przypięta własnym otworem wl
  const przypnij = (typ, rodzic, zid, h, par, wl) => {
    const z = m.zaczep(rodzic, zid), st = [1, -1].sort((p, q) => Math.abs(m.wSwiecie(rodzic, z, p).p[1] - h * 10) - Math.abs(m.wSwiecie(rodzic, z, q).p[1] - h * 10))[0];
    // miejsce składamy sami: m.miejsca odrzuca otwory, przy których pudełko pochyłej belki obok sięga za daleko
    const e = m.dodaj(typ, { el: rodzic, z, strona: st }, par);
    if (wl) { e.zaczep = wl; m.zmiana(); m.kolki(e); }
    if (Math.abs(m.uklad().get(e.id).m[13] - h * 10) > 1) throw new Error(`${typ} nie leży w płaszczyźnie ${h}`);
    return e;
  };
  // oś napędowa pierwsza: kto kręci maszyną bez silnika i korby (sprawdziany), bierze pierwszą ruchomą oś
  const osNap = os(pNap, 6, 3), osKor = os(pKor, 3, 2), osWah = os(pWah, 9, 8);
  const B = sciana('rama', osWah, k(osWah, 8), 'bok:' + pWah + ':1', { rozmiar: 'r5x11' });
  wsun('zebatka', osKor, 2, { zeby: 24 });
  wsun('zebatka', osNap, 2, { zeby: 8 });
  new Mechanika(m).przelicz();

  // korba, czop (wystaje tylko w stronę łącznika), łącznik i wahacz; pętlę domyka obrót osi wahacza
  const korba = wsun('belka-z-osia', osKor, 4, { dl: KR + 1 });
  const czop = na('os', korba, 'otw:' + KR, { dlugosc: 2 });
  { const y = w => { m.ustawParametr(czop, 'wysun', w); return m.wSwiecie(czop, m.zaczep(czop, 'poz:0')).p[1]; }; if (y(1) > y(-1)) y(1); }
  const wahacz = wsun('krzywka', osWah, 4, { mim: WAH });
  const lacznik = wsun('belka', czop, 6, { dl: LACZ + 1 });
  const wezel = przeciecie(xz(czop, 'poz:0'), LACZ * 20, xz(osWah, 'poz:0'), WAH * 20);
  if (!wezel) throw new Error('łącznik nie sięga do wahacza');
  {   // oś wahacza obracamy tak, żeby jego otwór trafił w węzeł (pod osią)
    const cel = wezel[0], odl = kk => { osWah.kat = ((kk % 360) + 360) % 360; m.zmiana(); const p = xz(wahacz, 'czop:' + WAH); return Math.hypot(p[0] - cel[0], p[1] - cel[1]); };
    let k0 = 0, naj = Infinity; for (let kk = 0; kk < 360; kk += 2) { const o = odl(kk); if (o < naj) { naj = o; k0 = kk; } }
    for (let d = 1; d > 1e-4; d /= 2) for (const kk of [k0 - d, k0 + d]) { const o = odl(kk); if (o < naj) { naj = o; k0 = kk; } }
    odl(k0);
  }
  celuj(lacznik, 'otw:' + LACZ, wezel[0]);
  spnijStyk(wahacz, 'czop:' + WAH, lacznik, 'otw:' + LACZ);
  const kier = (e, a, b) => { const p = xz(e, a), q = xz(e, b); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
  // łącznik dolnej belki: na tej samej osi, naprzeciw wahacza
  const lacz = wsun('krzywka', osWah, 16, { mim: 2 });
  for (let i = 0; i < 4 && Math.cos(kier(lacz, 'piasta', 'czop:1') - kier(wahacz, 'piasta', 'czop:1')) > -0.99; i++) m.obroc(lacz);
  if (Math.cos(kier(lacz, 'piasta', 'czop:1') - kier(wahacz, 'piasta', 'czop:1')) > -0.99) throw new Error('łącznik dolnej belki nie staje naprzeciw wahacza');
  const t0 = kier(lacz, 'piasta', 'czop:1') * 180 / Math.PI;
  if (t0 < KAT[0] - 1 || t0 > KAT[1] + 1) throw new Error('dolna belka nożyc nie stoi w swoim zakresie (' + t0.toFixed(0) + '°)');

  // Nożyce. Belka „w prawo” L (płaszczyzna 14) idzie od lewego dołu do prawej góry, belka „w lewo” R (12) — od prawego
  // dołu do lewej góry; krzyżują się środkowymi otworami. Pierwsza L siedzi na łączniku osi wahacza na dwóch kołkach.
  const dlB = 2 * s + 1, gora = 'otw:' + (2 * s), srodek = 'otw:' + s;
  const L1 = przypnij('belka', lacz, 'czop:1', 14, { dl: dlB }, 'otw:1');
  for (let i = 0; i < 4 && !(m.elementy.filter(e => e.nalezy === L1.id).length === 2 && Math.hypot(...xz(L1, 'otw:0').map((v, j) => v - xz(osWah, 'poz:0')[j])) < 1); i++) m.obroc(L1);
  if (m.elementy.filter(e => e.nalezy === L1.id).length !== 2) throw new Error('dolna belka nożyc nie trzyma się na dwóch kołkach');
  m.ustawLuz(L1, false);

  // Prawy dół nożyc wisi na dźwigni (belka RHO + 1) przypiętej jednym kołkiem do dolnego rogu ramy B — bez suwaka.
  // Góra to ta sama sztuczka obrócona: platforma jest ramą 5 × 11 wiszącą na prawej górze nożyc, a jej otwór dwa
  // w lewo i rząd wyżej trzyma taka sama dźwignia z lewą górą. Prawa góra i ten otwór są odbiciem osi wahacza i rogu
  // ramy B przez środek krzyża, więc ich odstęp się nie zmienia: platforma jedzie w górę i w dół, cały czas poziomo.
  // Policzone dla belek 9 i 11 i dźwigni 7 i 9: wszystko się składa w całym ruchu (kąt dźwigni z belką 51°–125°),
  // a górna dźwignia mija belkę nożyc w swojej płaszczyźnie o co najmniej 2,2 modułu.
  const F = 'bok:' + (pWah + 2) + ':0';
  const R1 = przypnij('belka', L1, srodek, 12, { dl: dlB }, srodek); m.ustawLuz(R1, true);
  const dzw = przypnij('belka', B, F, 10, { dl: RHO + 1 }); m.ustawLuz(dzw, true);
  {
    const M1 = xz(L1, srodek), BR = przeciecie(M1, s * 20, xz(B, F), RHO * 20);
    if (!BR) throw new Error('dźwignia nie sięga do nożyc');
    const cel = BR[0][0] > BR[1][0] ? BR[0] : BR[1];
    celuj(R1, 'otw:0', cel); celuj(dzw, 'otw:' + RHO, cel);
    spnijStyk(dzw, 'otw:' + RHO, R1, 'otw:0');
  }
  let R = R1, L = L1;
  for (let p = 2; p <= pietra; p++) {
    const L2 = przypnij('belka', R, gora, 14, { dl: dlB }); m.ustawLuz(L2, true);
    const R2 = przypnij('belka', L, gora, 12, { dl: dlB }); m.ustawLuz(R2, true);
    const M = przeciecie(xz(R, gora), s * 20, xz(L, gora), s * 20); if (!M) throw new Error('piętro nożyc się nie składa');
    celuj(L2, srodek, M[1]); celuj(R2, srodek, M[1]); spnijStyk(L2, srodek, R2, srodek);
    L = L2; R = R2;
  }
  // platforma: rama zawieszona otworem dolnego rzędu na prawej górze (płaszczyzna 16), stojąca prosto
  const TR = xz(L, gora), iP = 8;
  const plat = przypnij('rama', L, gora, 16, { rozmiar: 'r5x11' }, 'bok:' + iP + ':0'); m.ustawLuz(plat, true);
  const Q = 'bok:' + (iP - 2) + ':1';
  if (celuj(plat, Q, [TR[0] - 40, TR[1] + 80]) > 0.5) throw new Error('platforma nie staje prosto');
  const dzwG = przypnij('belka', plat, Q, 14, { dl: RHO + 1 }); m.ustawLuz(dzwG, true);
  if (celuj(dzwG, 'otw:' + RHO, xz(R, gora)) > 0.5) throw new Error('górna dźwignia nie sięga do lewej góry nożyc');
  spnijStyk(dzwG, 'otw:' + RHO, R, gora);

  // Napęd: silnik przypięty czołem do ramy A (dwa kołki obok osi napędowej), wyjściem na oś napędową. Ręcznie: korba albo
  // pokrętło na tej osi, albo korba na osobnej osi, która zębatką 8 kręci zębatką 40 na osi napędowej (wolno i lekko).
  const idNap = osNap.id, idA = A.id;
  const naZewnatrz = (typ, o, h, par) => {
    const e = wsun(typ, o, h, par);
    if (m.uklad().get(e.id).m[5] > 0) { e.lustro = !e.lustro; m.zmiana(); }
    if (m.uklad().get(e.id).m[5] > 0) throw new Error(typ + ' nie daje się obrócić rączką na zewnątrz');
    return e;
  };
  naped(() => {
    if (!m.silnikNaOs(m.el(idNap), { rozmiar: 'sredni', moc: 30 })) throw new Error('silnik nie mieści się przy osi napędowej');
  }, () => {
    const o = m.el(idNap);
    if (reka === 'korba') naZewnatrz('korba', o, -2, { rodzaj: 'raczka', dl: dlKorby });
    else if (reka === 'pokretlo') naZewnatrz('pokretlo', o, -2, pokretlo);
    else {
      wsun('zebatka', o, -2, { zeby: 40 });
      const o2 = na('os', m.el(idA), 'bok:' + (pNap + 3) + ':1', { dlugosc: 3 }); m.ustawParametr(o2, 'wysun', 2);
      wsun('zebatka', o2, -2, { zeby: 8 });
      new Mechanika(m).przelicz();
      naZewnatrz('korba', o2, -4, { rodzaj: 'raczka', dl: 2 });
    }
  });
};

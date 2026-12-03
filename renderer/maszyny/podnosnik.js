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
  const reka = r ? r.z(['korba', 'pokretlo', 'przekladnia']) : 'korba';
  const dlKorby = r ? r.int(2, 4) : 2, pokretlo = { srednica: r ? r.int(3, 5) : 4, uchwyt: r ? r.z(['raczka', 'karby']) : 'raczka' };

  // Dwie ramy 5 × 11: ściana A w płaszczyźnie 0, ściana B w 8 (połówki modułu wzdłuż osi). Górny rząd otworów: oś napędowa
  // (1), oś korby (3), oś wahacza (8). Między ramami: zębatki (2), korba i wahacz (4), łącznik (6). Za ramą B: prowadnica
  // dolnego suwaka (10), belki nożyc „w lewo” (12), belki „w prawo” (14), łącznik dolnej belki z osią wahacza (16).
  // Na górze platforma (prowadnica) w płaszczyźnie 10.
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

  // Dolny suwak: prowadnica na ramie B (otworami w górnym rzędzie, torem nad nimi), w niej tłok; prawy dół nożyc chodzi
  // po linii pół modułu nad osią wahacza. Prowadnica jest tak długa, żeby tłok zmieścił się w całym ruchu.
  const xA = xz(osWah, 'poz:0')[0];
  const prawyDol = th => { const t = th * Math.PI / 180, mx = s * Math.cos(t), mz = s * Math.sin(t) - 0.5; return mx + Math.sqrt(s * s - mz * mz); };   // w modułach od osi wahacza
  const zakres = [KAT[0] - 2, KAT[1] + 2].map(prawyDol), lo = Math.min(...zakres), hi = Math.max(...zakres);
  // prowadnica zaczyna się otwór za osią wahacza (dwa kołki w ostatnich otworach ramy B), środek ma srP modułów od osi
  const dlP = [7, 9, 11, 13].find(d => d / 2 - 0.3 >= Math.max(hi - (d + 1) / 2, (d + 1) / 2 - lo)), srP = (dlP + 1) / 2;
  if (!dlP) throw new Error('dolny suwak nie mieści się w prowadnicy');
  // prowadnica o długości dlP, której środek wypada srodekX, przypięta na dwóch kołkach do otworów ramy, z torem nad (+1) albo pod (−1)
  const prowadnica = (e, otwory, h, srodekX, tor) => {
    for (const zid of otwory) {
      const p = przypnij('prowadnica', e, zid, h, { dl: dlP });
      for (let j = 0; j < dlP; j++) for (let o = 0; o < 4; o++) {
        p.zaczep = 'otw:' + j; p.obrot = o; m.zmiana(); m.kolki(p);
        if (m.elementy.filter(x => x.nalezy === p.id).length !== 2) continue;
        const a = xz(p, 'otw:0'), b = xz(p, 'otw:' + (dlP - 1)), t = xz(p, 'tor');
        if (Math.abs(a[1] - b[1]) > 0.5 || Math.sign(t[1] - a[1]) !== tor || Math.abs((a[0] + b[0]) / 2 - srodekX) > 0.5) continue;
        m.ustawLuz(p, false);
        return p;
      }
      m.usun(p.id);
    }
    return null;
  };
  const Pd = prowadnica(B, Array.from({ length: 11 - pWah - 1 }, (_, i) => 'bok:' + (pWah + 1 + i) + ':1'), 10, xA + srP * 20, 1);
  if (!Pd) throw new Error('dolna prowadnica nie pasuje do ramy');
  if (Math.min(xz(Pd, 'otw:0')[0], xz(Pd, 'otw:' + (dlP - 1))[0]) < xA + 15) throw new Error('dolna prowadnica wchodzi na oś wahacza');
  const tlok = na('tlok', Pd, 'tor');
  // tłok tak, żeby jego sworzeń stał tam, gdzie prawy dół pierwszego piętra
  const ustawSuw = (tl, x) => { tl.suw = 0; m.zmiana(); const x0 = xz(tl, 'sworzen')[0]; tl.suw = 10; m.zmiana(); const x1 = xz(tl, 'sworzen')[0]; tl.suw = (x - x0) * 10 / (x1 - x0); m.zmiana(); };
  {
    const M1 = xz(L1, srodek), zb = xz(tlok, 'sworzen')[1], dz = M1[1] - zb;
    ustawSuw(tlok, M1[0] + Math.sqrt(s * s * 400 - dz * dz));
  }
  let R = przypnij('belka', tlok, 'sworzen', 12, { dl: dlB }); m.ustawLuz(R, true);
  celuj(R, srodek, xz(L1, srodek)); spnijStyk(L1, srodek, R, srodek);
  let L = L1;
  for (let p = 2; p <= pietra; p++) {
    const L2 = przypnij('belka', R, gora, 14, { dl: dlB }); m.ustawLuz(L2, true);
    const R2 = przypnij('belka', L, gora, 12, { dl: dlB }); m.ustawLuz(R2, true);
    const M = przeciecie(xz(R, gora), s * 20, xz(L, gora), s * 20); if (!M) throw new Error('piętro nożyc się nie składa');
    celuj(L2, srodek, M[1]); celuj(R2, srodek, M[1]); spnijStyk(L2, srodek, R2, srodek);
    L = L2; R = R2;
  }

  // Góra: krótka belka na dwóch kołkach przedłuża prawą górę nożyc do płaszczyzny 12; na niej (jednym kołkiem) wisi
  // platforma — prowadnica z torem pod otworami, w której tłok trzyma lewą górę. Lewa góra jest zawsze pół modułu niżej
  // niż prawa (tak jak prawy dół jest pół modułu wyżej niż lewy), więc platforma stoi poziomo w całym ruchu.
  const E = przypnij('belka', L, 'otw:' + (2 * s - 1), 12, { dl: 2 });
  const naGorze = () => m.elementy.filter(e => e.nalezy === E.id).length === 2 && Math.hypot(...xz(E, 'otw:1').map((v, j) => v - xz(L, gora)[j])) < 1;
  for (let i = 0; i < 4 && !naGorze(); i++) m.obroc(E);
  if (!naGorze()) throw new Error('przedłużka nożyc nie trzyma się na dwóch kołkach');
  m.ustawLuz(E, false);
  const gE = 'otw:1';
  // platforma: środek tam, gdzie leży środek ruchu lewej góry (ten sam rachunek co na dole)
  const TR = xz(E, gE), TL = xz(R, gora);
  // środek platformy q modułów w lewo od prawej góry: tłok (w lewej górze) chodzi wtedy od q − hi do q − lo od środka
  let dlG = 0, q = 0;
  for (const d of [7, 9, 11, 13]) { for (let x = (d - 1) / 2; x >= 0 && !dlG; x--) if (x - lo <= d / 2 - 0.3 && hi - x <= d / 2 - 0.3) { dlG = d; q = x; } if (dlG) break; }
  if (!dlG) throw new Error('platforma nie mieści ruchu nożyc');
  let Pg = null;
  for (let j = 0; j < dlG && !Pg; j++) for (const zn of [1, -1]) {
    const p = przypnij('prowadnica', E, gE, 10, { dl: dlG }, 'otw:' + j); m.ustawLuz(p, true);
    celuj(p, j ? 'otw:0' : 'otw:1', [TR[0] + zn * (j ? -j : 1) * 20, TR[1]]);
    const a = xz(p, 'otw:0'), b = xz(p, 'otw:' + (dlG - 1)), t = xz(p, 'tor'), sr = (a[0] + b[0]) / 2;
    if (Math.abs(a[1] - b[1]) < 0.5 && t[1] < a[1] && Math.abs(sr - (TR[0] - q * 20)) < 1) { Pg = p; break; }
    m.usun(p.id);
  }
  if (!Pg) throw new Error('platforma nie pasuje');
  const tlokG = na('tlok', Pg, 'tor');
  ustawSuw(tlokG, TL[0]);
  if (Math.abs(xz(tlokG, 'sworzen')[1] - TL[1]) > 1) throw new Error('lewa góra nożyc nie trafia w tor platformy');
  spnijStyk(tlokG, 'sworzen', R, gora);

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

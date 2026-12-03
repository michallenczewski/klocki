// Wywrotka z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie, ikona
// i buduj (zob. spis.js).
//
// Podwozie: dwie belki 15 (ściany A i B), osiem modułów od siebie, spięte osiami kół. Otwory ścian (od przodu):
//   1  — oś silnika: silnik przypięty czołem do ściany A od środka (kołki w otworach 0 i 2), pod kabiną; zębatka 8
//        za ścianą A
//   3  — przednie koła, zębatka 24 za ścianą A (napędzane)
//   5–13 — pojemnik na baterie przypięty od środka do ściany A, nisko między osiami
//   14 — tylne koła (toczą się same); na tej osi siedzą też ściana B i rama B
// Na zewnątrz ścian stoją dwie ramy 7 × 11 (otwory 6–16, od osi kół do 6 modułów w górę): niosą kabinę, oś zawiasu
// skrzyni (górny rząd, otwór 16) i mechanizm podnoszenia.
// Skrzynia: na osi zawiasu na krzyżu łącznik z kołkami (środek), na nim belka 9 na płasko, na niej paka; ramię zawiasu
// (korba z otworem, 3 moduły w dół) też siedzi na krzyżu tej osi — skrzynia obraca się razem z osią.
// Podnoszenie (ręcznie): korba w górnym rzędzie ramy B → zębatka 8 → zębatka 24 na osi dźwigni → dźwignia (belka na oś,
// ramię 1) → łącznik (belka 5) → ramię zawiasu. Czworobok przegubowy: dźwignia 1, łącznik 4, ramię 3, podstawa 4 —
// dźwignia obraca się w kółko, a skrzynia jeździ od leżenia do ~41° i z powrotem (trzy obroty korby).
// Kabina (drukowana „ciężarówka”) na belce T i belce w poprzek, na dwóch łącznikach kątowych w przednich słupkach ram.
// Napęd jazdy: silnik → zębatka 8 → zębatka 24 na osi przednich kół.
// Uwaga: części skrzyni, które się z nią przechylają, mają otwory wzdłuż osi zawiasu albo są rodzicem paki — pudełka
// przechylonych pionowych walców program bierze za kolizję z paką.
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Wywrotka';
export const rodzaj = 'jezdzi';
export const zasilanie = 'bateria';
// wywrotka z boku: kabina z przodu, uniesiona skrzynia z tyłu, dwa koła
export const ikona = [
  ['circle', { cx: 7, cy: 21, r: 3.5 }], ['circle', { cx: 21, cy: 21, r: 3.5 }],
  ['path', { d: 'M3 18v-7h6v7' }], ['path', { d: 'M11 15l13-8 2 4-12 7z' }], ['path', { d: 'M3 18h23' }],
];

const M = 20;

export const buduj = ({ m, na, naOsi, strona, sciana, kNaOsi, celuj, przeciecie, xz, spnijStyk, wybor }) => {
  // ---- odmiany ----
  const kolo = { srednica: wybor([48, 52, 48, 44], 48), szer: 2, opona: wybor(['terenowa', 'traktorowa', 'szosowa'], 'terenowa'), felga: wybor(['dziurki', 'szprychy', 'gwiazda', 'pelna'], 'dziurki') };
  const paka = { dl: wybor([8, 8, 6], 8), sz: wybor([5, 7, 7], 7), burta: wybor([1, 2, 2, 3], 2), tyl: wybor(['otwarty', 'zamkniety'], 'otwarty') };   // dłuższa weszłaby w kabinę
  const kab = { ksztalt: 'ciezarowka', rozmiar: 4, wys: wybor([2, 3, 3], 3) };
  const korba = { rodzaj: 'raczka', dl: wybor([2, 3], 2) };

  // ---- pomocnicy ----
  // Y świata w połówkach modułu: ściana A w 0, ściana B w 16 (znak ustalamy po pierwszej osi). X: otwory ściany A.
  const A = na('belka', null, null, { dl: 15 });
  let zn = 1;
  const Y = h => h * 10 * zn;
  const P = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p;
  const X = i => P(A, 'otw:0')[0] + i * M;
  // oś w otworze otw części r, której środek leży w płaszczyźnie h
  const os = (r, otw, dl, h) => {
    const o = na('os', r, typeof otw === 'number' ? 'otw:' + otw : otw, { dlugosc: dl });
    for (const w of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 9, -9, 10, -10, 11, -11]) {
      m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - Y(h)) < 0.5) return o;
    }
    throw new Error(`oś w otworze ${otw} nie staje środkiem w ${h}`);
  };
  const w = (typ, o, h, par, opc) => naOsi(typ, o, kNaOsi(o, Y(h)), par, opc);
  // otwór części e (z osią wzdłuż Y świata) w punkcie: otwór i ściany, z modułów nad osiami kół
  const otwor = (e, i, z) => {
    const zz = m.zaczepy(e).find(q => q.typ === 'okragly' && Math.hypot(P(e, q.id)[0] - X(i), P(e, q.id)[2] - z * M) < 1);
    if (!zz) throw new Error(`${e.typ}: brak otworu ${i}, ${z}`); return zz.id;
  };
  const kolki = e => m.elementy.filter(x => x.nalezy === e.id).length;
  { const o = na('os', A, 'otw:14', { dlugosc: 9 }); m.ustawParametr(o, 'wysun', 6); zn = Math.sign(m.uklad().get(o.id).m[13]) || 1; m.usun(o.id); }

  // ---- podwozie ----
  // tylna oś niesie ścianę B i ramę B; koła na zewnątrz ram
  const tyl = os(A, 14, 16, 8);
  const B = sciana('belka', tyl, kNaOsi(tyl, Y(16)), 'otw:14', { dl: 15 });
  if (Math.abs(P(B, 'otw:0')[0] - X(0)) > 1) { B.kat = 180; m.zmiana(); }
  if (Math.abs(P(B, 'otw:0')[0] - X(0)) > 1) throw new Error('ściana B nie stoi równo z A');
  const przod = os(A, 3, 16, 8);
  for (const o of [przod, tyl]) { w('kolo', o, -5, kolo); w('kolo', o, 21, kolo); }
  w('zebatka', przod, -2, { zeby: 24 }); w('tulejka', przod, 18);
  // oś silnika: zębatka 8 za ścianą A; silnik od środka (na końcu budowy)
  const osS = os(A, 1, 3, 0); w('zebatka', osS, -2, { zeby: 8 });

  // pojemnik na baterie: od środka przy ścianie A, środkiem nad otworem 9 (kołki w otworach 8 i 12)
  {
    let bat = null;
    for (const i of [6, 8, 10, 12]) {
      const e = m.dodaj('bateria-aaa', strona('bateria-aaa', A, 'otw:' + i, {}, zn));
      if (Math.abs((m.pudlo(e).min[0] + m.pudlo(e).max[0]) / 2 - X(9)) < 1 && m.pudlo(e).min[2] > -M) { bat = e; break; }
      m.usun(e.id);
    }
    if (!bat) throw new Error('pojemnik nie staje nad otworem 9');
  }

  // ramy 7 × 11 na zewnątrz ścian (otwory 6–16, od osi kół do 6 modułów w górę): rama A dolnym rzędem na kołkach
  // w ścianie A, rama B nasadzona na tylną oś (jak ściana B)
  const stoi = f => { const q = P(f, 'bok:10:1'), q0 = P(f, 'bok:0:0'); return Math.abs(q[0] - X(16)) < 1 && Math.abs(q[2] - 6 * M) < 1 && Math.abs(q0[0] - X(6)) < 1 && Math.abs(q0[2]) < 1; };
  const RA = m.dodaj('rama', strona('rama', A, 'otw:6', { rozmiar: 'r7x11' }, -zn), { rozmiar: 'r7x11' });
  for (let i = 0; i < 4 && !stoi(RA); i++) m.obroc(RA);
  if (!stoi(RA)) throw new Error('rama A nie stoi nad ścianą');
  const RB = sciana('rama', tyl, kNaOsi(tyl, Y(18)), 'bok:8:0', { rozmiar: 'r7x11' });
  for (const k of [0, 90, 180, 270]) { RB.kat = k; m.zmiana(); if (stoi(RB)) break; }
  if (!stoi(RB)) throw new Error('rama B nie stoi nad ścianą');

  // korba podnoszenia na osi w górnym rzędzie ramy B (otwór 10) z zębatką 8. Stawiamy ją przed skrzynią: przy kręceniu
  // „korbą” program bierze pierwszą oś z korbą, a ramię zawiasu też jest korbą (z otworem)
  const osK = os(RB, otwor(RB, 10, 6), 3, 20);
  w('zebatka', osK, 20, { zeby: 8 });
  const kr = w('korba', osK, 22, korba);
  if (m.uklad().get(kr.id).m[5] * zn < 0) { kr.lustro = !kr.lustro; m.zmiana(); }

  // ---- skrzynia ----
  // zawias: oś w górnym rzędzie ram, otwór 16; dwa łączniki kątowe w płaszczyznach 4 i 12
  // Zawias: oś w górnym rzędzie ram (otwór 16). Na niej na krzyżu: łącznik z kołkami w środku (płaszczyzna 8) i ramię
  // (korba z otworem, 3 moduły w dół) w płaszczyźnie 16 — skrzynia obraca się razem z osią.
  const H = [X(16), 6 * M], TH = 2 * Math.PI / 180;   // skrzynia zbudowana prawie płasko (2°), tuż nad dolnym położeniem
  const obr = (x, z) => { const dx = x - H[0], dz = z - H[1]; return [H[0] + dx * Math.cos(TH) + dz * Math.sin(TH), H[1] - dx * Math.sin(TH) + dz * Math.cos(TH)]; };
  const kolo360 = (ustaw, odl) => {   // kąt (w stopniach), przy którym odl() jest najmniejsza
    let k0 = 0, naj = Infinity; for (let k = 0; k < 360; k += 1) { ustaw(k); const o = odl(); if (o < naj) { naj = o; k0 = k; } }
    for (let d = 0.5; d > 1e-4; d /= 2) for (const k of [k0 - d, k0 + d]) { ustaw(k); const o = odl(); if (o < naj) { naj = o; k0 = k; } }
    ustaw(k0); return naj;
  };
  const zaw = os(RA, otwor(RA, 16, 6), 11, 8);
  const zl = w('lacznik-osi-kolek', zaw, 8);
  const [przedni, tylny] = ['bok:0', 'bok:1'].sort((a, b) => P(zl, a)[0] - P(zl, b)[0]);
  if (kolo360(k => { zaw.kat = ((k % 360) + 360) % 360; m.zmiana(); }, () => Math.hypot(...xz(zl, przedni).map((v, i) => v - obr(X(15), 6 * M)[i]))) > 0.5) throw new Error('łącznik zawiasu nie staje przed osią');
  // część przypięta do otworu zid rodzica od góry (gora = 1) albo od dołu (−1), dowolnym własnym otworem i obrotem,
  // tak żeby spełniła ok(e)
  const przypnij = (typ, rodzic, zid, par, gora, ok) => {
    const mj = m.miejsca(typ, null, par).filter(x => x.el === rodzic && x.z.id === zid && x.strona).sort((a, b) => (m.wSwiecie(rodzic, b.z, b.strona).p[2] - m.wSwiecie(rodzic, a.z, a.strona).p[2]) * gora)[0];
    if (!mj) throw new Error(`brak miejsca ${zid} dla ${typ}`);
    const e = m.dodaj(typ, mj, par), z0 = m.zaczep(e, e.zaczep);
    for (const z of m.zaczepy(e).filter(q => q.typ === 'okragly' && q.n.every((v, k) => Math.abs(v - z0.n[k]) < 0.01))) {
      e.zaczep = z.id; m.zmiana(); m.kolki(e);
      for (let i = 0; i < 4; i++) { if (ok(e)) return e; m.obroc(e); }
    }
    m.usun(e.id); throw new Error(`${typ} nie staje przy ${zid}`);
  };
  const sr = e => (m.pudlo(e).min[0] + m.pudlo(e).max[0]) / 2;
  const obok = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2;   // na jednej pionowej osi (z dokładnością do 2 jednostek)
  // dno: belka 9 na płasko, dwoma kołkami w łączniku (jej otwory 6 i 8), wysunięta do przodu do otworu 9
  const dno = przypnij('belka', zl, przedni, { dl: 9 }, 1, e => kolki(e) >= 2 && obok(P(e, 'otw:0'), [X(9), Y(8)]) || obok(P(e, 'otw:8'), [X(9), Y(8)]) && kolki(e) >= 2);
  // paka na dwóch otworach dna, tyłem moduł przed zawiasem (otwarty tył, gdy jest, od strony zawiasu)
  const srP = 14.5 - paka.dl / 2, otwP = m.zaczepy(dno).filter(q => q.grupa === 'otw').map(q => q.id).sort((a, b) => Math.abs(P(dno, a)[0] - X(srP - 0.5)) - Math.abs(P(dno, b)[0] - X(srP - 0.5)))[0];
  const tylPaki = e => m.wSwiecie(e, { p: [-paka.dl * M / 2, 0, M], n: [0, 0, 1] }).p[0];
  przypnij('skrzynia-ladunkowa', dno, otwP, paka, 1, e => kolki(e) >= 2 && Math.abs(sr(e) - X(srP)) < 4 && tylPaki(e) > sr(e) && Math.abs((m.pudlo(e).min[1] + m.pudlo(e).max[1]) / 2 - Y(8)) < 2);
  // ramię zawiasu: korba z otworem w płaszczyźnie 16, czopem 3 moduły w dół
  const ramie = w('korba', zaw, 16, { rodzaj: 'otwor', dl: 4 });
  for (let i = 0; i < 4 && P(ramie, 'czop')[2] > H[1] - 2 * M; i++) m.obroc(ramie);
  if (P(ramie, 'czop')[2] > H[1] - 2 * M) throw new Error('ramię zawiasu nie staje w dół');

  // ---- podnoszenie ----
  // Dźwignia: belka na oś (ramię 1) na osi w górnym rzędzie ramy B (otwór 12), w płaszczyźnie 16; łącznik (belka 5,
  // płaszczyzna 14) od jej otworu do czopu ramienia zawiasu, pod skrzynią. Czworobok: dźwignia 1, łącznik 4, ramię 3,
  // podstawa 4 — dźwignia obraca się w kółko, a skrzynia jeździ od 0° do ~41°.
  const G = os(RB, otwor(RB, 12, 6), 3, 18), dz = w('belka-z-osia', G, 16, { dl: 2 });
  const wezel = przeciecie(xz(G, 'poz:0'), 1 * M, xz(ramie, 'czop'), 4 * M);
  if (!wezel) throw new Error('łącznik nie sięga od dźwigni do ramienia zawiasu');
  kolo360(k => { G.kat = ((k % 360) + 360) % 360; m.zmiana(); }, () => Math.hypot(...xz(dz, 'otw:1').map((v, i) => v - wezel[1][i])));
  const lacz = m.dodaj('belka', strona('belka', dz, 'otw:1', { dl: 5 }, -zn), { dl: 5 }); m.ustawLuz(lacz, true);
  if (celuj(lacz, 'otw:4', xz(ramie, 'czop')) > 0.5) throw new Error('łącznik nie trafia w ramię zawiasu');
  spnijStyk(lacz, 'otw:4', ramie, 'czop');
  new Mechanika(m).przelicz();
  // zębatka 24 na osi dźwigni: korba (zębatka 8) obraca ją trzy razy wolniej — trzy obroty korby na jedno podniesienie
  // i opuszczenie skrzyni
  w('zebatka', G, 20, { zeby: 24 });

  // ---- kabina ----
  // Dwa łączniki kątowe przypięte na sztywno od środka do przednich słupków ram (otwór 6, 5 modułów w górę), otworem
  // bocznym do przodu i w górę; na nich belka 9 w poprzek, na niej belka T (noga do przodu, w płaszczyźnie 8), a na jej
  // nodze kabina — nad silnikiem i przednimi kołami.
  const wspornik = (rama, znak) => {
    const e = m.dodaj('lacznik-katowy', strona('lacznik-katowy', rama, otwor(rama, 6, 5), {}, znak)); m.ustawLuz(e, false);
    for (let i = 0; i < 4 && !(P(e, 'bok')[0] < X(5.5) && Math.abs(m.wSwiecie(e, m.zaczep(e, 'bok')).n[2]) > 0.99); i++) m.obroc(e);
    if (!(P(e, 'bok')[0] < X(5.5))) throw new Error('wspornik kabiny nie staje do przodu');
    return e;
  };
  const wA = wspornik(RA, zn), wB = wspornik(RB, -zn);
  const poprzeczka = przypnij('belka', wA, 'bok', { dl: 9 }, 1, e => ['otw:0', 'otw:8'].some(q => obok(P(e, q), P(wB, 'bok'))));
  spnijStyk(poprzeczka, ['otw:0', 'otw:8'].find(q => obok(P(poprzeczka, q), P(wB, 'bok'))), wB, 'bok');
  const pop6 = m.zaczepy(poprzeczka).filter(q => q.grupa === 'otw').map(q => q.id).find(q => Math.abs(P(poprzeczka, q)[1] - Y(6)) < 2);
  const Tk = przypnij('belka-t', poprzeczka, pop6, {}, 1, e => kolki(e) >= 2 && Math.abs(P(e, 'otw:1')[1] - Y(8)) < 2 && P(e, 'noga:2')[0] < P(e, 'otw:1')[0] - M);
  const przodKab = e => m.wSwiecie(e, { p: [kab.rozmiar * M / 2, 0, M], n: [0, 0, 1] }).p[0];
  przypnij('kabina', Tk, 'noga:1', kab, 1, e => kolki(e) >= 2 && przodKab(e) < sr(e));

  // ---- silnik ----
  // silnik przypięty czołem do ściany A od środka (kołki w otworach 0 i 2), wyjściem na oś silnika (otwór 1); pod kabiną
  const idS = osS.id;
  if (!m.silnikNaOs(m.el(idS), { rozmiar: 'sredni', moc: 30 })) throw new Error('silnik nie mieści się na osi silnika');
  new Mechanika(m).przelicz();
};

// Ładowarka z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie,
// ikona i buduj (zob. spis.js).
//
// Podwozie: dwie belki 15 (ściany A i B), osiem modułów od siebie, spięte osiami kół. Otwory ścian (od przodu):
//   0  — przednie koła, zębatka 24 za ścianą A (napędzane)
//   2  — oś silnika: silnik przypięty czołem do ściany A od środka (kołki w otworach 1 i 3); zębatka 8 za ścianą A
//   5–13 — pojemnik na baterie przypięty od środka do ściany A, nisko między osiami
//   14 — oś bez kół: niesie ścianę B i ramę B
// Na zewnątrz ścian stoją dwie ramy 7 × 11 (otwory 5–15, od osi kół do 6 modułów w górę).
// Zawieszenie (4.12.2026, z prawdziwych części; budowa w os-wahliwa.js): tylna oś jest wahliwa, jak w prawdziwych
// ładowarkach. Poprzeczna oś przechodzi przez tylne słupki ram (otwór 15, dwa moduły w górę) i nie kręci się — trzyma
// ją cienka belka z otworem krzyżowym, przypięta na sztywno od zewnątrz do ramy A. Za ramą, pod tą osią, wisi na
// jednym kołku (luźno) belka 9 w poprzek; kołysze się na boki, a dwa amortyzatory 6,5 (731c01) od słupków nad nią
// trzymają ją poziomo i pozwalają wychylić się do ok. ±12°. Tylne koła (toczą się same) wiszą na łącznikach kątowych
// moduł pod belką, czyli na wysokości przednich — koła są tej samej wielkości i ładowarka stoi poziomo. Rozstaw tylnych
// kół jest o pięć modułów szerszy niż przednich (2,5 z każdej strony): kołyszące się koła nie mogą ocierać o ramy. Przednia oś z napędem jest
// sztywna, więc ramiona z łyżką pracują bez zmian.
// Ramiona: oś obrotu w górnym rzędzie ram (otwór 5). Ramię A (belka 13) obraca się na niej luźno; w jego końcu siedzi
// oś, na niej łyżka (na sztywno, poziomo) i ramię B (na sztywno, równo z ramieniem A) — ramiona i łyżka są jedną
// bryłą. Ramiona w płaszczyznach 4 i 12, łyżka (szersza, 6 modułów) pod ich końcami.
// Podnoszenie (ręcznie): korba na osi w przednim słupku ramy B (otwór 5, 4 moduły w górę) → dźwignia (belka na oś,
// ramię 1, płaszczyzna 16) → łącznik (belka 7, płaszczyzna 14) → ramię B 6 modułów przed osią obrotu. Czworobok
// przegubowy: dźwignia 1, łącznik 6, ramię 6, podstawa 2 — dźwignia obraca się w kółko (jeden obrót korby), a ramiona
// jeżdżą od łyżki nisko nad ziemią do ~60° w górę i z powrotem.
// Kabina (drukowana) z tyłu, nad pojemnikiem, na belce w poprzek i dwóch łącznikach kątowych w tylnych słupkach ram.
// Napęd jazdy: silnik → zębatka 8 → zębatka 24 na osi przednich kół.
import { Mechanika } from '../mechanika.js';
import { osWahliwa } from './os-wahliwa.js';

export const nazwa = 'Ładowarka';
export const rodzaj = 'jezdzi';
export const zasilanie = 'bateria';
// ładowarka z boku: duże koła, kabina, ramię z łyżką z przodu
export const ikona = [
  ['circle', { cx: 10, cy: 21, r: 4.5 }], ['circle', { cx: 22, cy: 21, r: 4.5 }],
  ['path', { d: 'M17 15V8h6v7' }], ['path', { d: 'M15 11L6 17' }], ['path', { d: 'M2 15h5l1 5H3z' }],
];

const M = 20;

export const buduj = ({ m, na, naOsi, strona, sciana, kNaOsi, celuj, przeciecie, xz, spnijStyk, wybor }) => {
  // ---- odmiany ----
  // opony bez wysokich klocków bieżnika: obracające się klocki traktorowej opony program brał za kolizję z osią korby
  const kolo = { srednica: wybor([56, 56, 60], 56), szer: 2, opona: wybor(['terenowa', 'balonowa', 'terenowa'], 'terenowa'), felga: wybor(['dziurki', 'szprychy', 'gwiazda', 'pelna'], 'szprychy') };
  const lyzka = { szer: 6, dl: wybor([2, 3, 3], 3) };   // boki węższej łyżki trafiałyby pod ramiona
  const kab = { ksztalt: wybor(['kostka', 'ciezarowka'], 'kostka'), rozmiar: 4, wys: wybor([2, 3], 3) };
  const korba = { rodzaj: 'raczka', dl: 2 };   // dłuższa zahacza o przednie koło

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
  // kąt (w stopniach), przy którym odl() jest najmniejsza
  const kolo360 = (ustaw, odl) => {
    let k0 = 0, naj = Infinity; for (let k = 0; k < 360; k += 1) { ustaw(k); const o = odl(); if (o < naj) { naj = o; k0 = k; } }
    for (let d = 0.5; d > 1e-4; d /= 2) for (const k of [k0 - d, k0 + d]) { ustaw(k); const o = odl(); if (o < naj) { naj = o; k0 = k; } }
    ustaw(k0); return naj;
  };
  const katem = e => k => { e.kat = ((k % 360) + 360) % 360; m.zmiana(); };
  const odl2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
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
  { const o = na('os', A, 'otw:14', { dlugosc: 9 }); m.ustawParametr(o, 'wysun', 6); zn = Math.sign(m.uklad().get(o.id).m[13]) || 1; m.usun(o.id); }

  // ---- podwozie ----
  // tylna oś niesie ścianę B i ramę B; koła na zewnątrz ram
  const tyl = os(A, 14, 11, 8);
  const B = sciana('belka', tyl, kNaOsi(tyl, Y(16)), 'otw:14', { dl: 15 });
  if (Math.abs(P(B, 'otw:0')[0] - X(0)) > 1) { B.kat = 180; m.zmiana(); }
  if (Math.abs(P(B, 'otw:0')[0] - X(0)) > 1) throw new Error('ściana B nie stoi równo z A');
  const przod = os(A, 0, 16, 8);
  w('kolo', przod, -5, kolo); w('kolo', przod, 21, kolo);
  w('zebatka', przod, -2, { zeby: 24 }); w('tulejka', przod, 18);
  // oś silnika: zębatka 8 za ścianą A; silnik od środka (na końcu budowy)
  const osS = os(A, 2, 3, 0); w('zebatka', osS, -2, { zeby: 8 });

  // pojemnik na baterie: od środka przy ścianie A, środkiem nad otworem 9 (kołki w otworach 8 i 12)
  {
    let bat = null;
    for (const i of [6, 8, 10, 12]) {
      const e = m.dodaj('bateria-aaa', strona('bateria-aaa', A, 'otw:' + i, {}, zn));
      if (Math.abs(sr(e) - X(9)) < 1 && m.pudlo(e).min[2] > -M) { bat = e; break; }
      m.usun(e.id);
    }
    if (!bat) throw new Error('pojemnik nie staje nad otworem 9');
  }

  // ramy 7 × 11 na zewnątrz ścian (otwory 5–15, od osi kół do 6 modułów w górę): rama A dolnym rzędem na kołkach
  // w ścianie A, rama B nasadzona na tylną oś (jak ściana B)
  const stoi = f => { const q = P(f, 'bok:10:1'), q0 = P(f, 'bok:0:0'); return Math.abs(q[0] - X(15)) < 1 && Math.abs(q[2] - 6 * M) < 1 && Math.abs(q0[0] - X(5)) < 1 && Math.abs(q0[2]) < 1; };
  const RA = m.dodaj('rama', strona('rama', A, 'otw:5', { rozmiar: 'r7x11' }, -zn), { rozmiar: 'r7x11' });
  for (let i = 0; i < 4 && !stoi(RA); i++) m.obroc(RA);
  if (!stoi(RA)) throw new Error('rama A nie stoi nad ścianą');
  const RB = sciana('rama', tyl, kNaOsi(tyl, Y(18)), 'bok:9:0', { rozmiar: 'r7x11' });
  for (const k of [0, 90, 180, 270]) { RB.kat = k; m.zmiana(); if (stoi(RB)) break; }
  if (!stoi(RB)) throw new Error('rama B nie stoi nad ścianą');

  // korba podnoszenia na osi dźwigni w przednim słupku ramy B (otwór 5, 4 moduły w górę), na zewnątrz. Stawiamy ją
  // wcześnie: przy kręceniu „korbą” program bierze pierwszą oś z korbą.
  const G = os(RB, otwor(RB, 5, 4), 3, 18);
  const kr = w('korba', G, 20, korba);
  if (m.uklad().get(kr.id).m[5] * zn < 0) { kr.lustro = !kr.lustro; m.zmiana(); }

  // ---- ramiona i łyżka ----
  // Ramię A: belka 13 na osi obrotu otworem 12, w płaszczyźnie 4; koniec (otwór 0) 12 modułów przed osią, 36,5° w dół
  // (ramiona zbudowane 2° nad dolnym położeniem).
  const H = [X(5), 6 * M], SPAD = 36.5 * Math.PI / 180;
  const pod = os(RA, otwor(RA, 5, 6), 11, 8);
  const rA = sciana('belka', pod, kNaOsi(pod, Y(4)), 'otw:12', { dl: 13 }); m.ustawLuz(rA, true);
  if (celuj(rA, 'otw:0', [H[0] - 12 * M * Math.cos(SPAD), H[1] - 12 * M * Math.sin(SPAD)]) > 0.5) throw new Error('ramię nie staje');
  // oś w końcu ramienia A: łyżka (płaszczyzna 8) i ramię B (płaszczyzna 12); łyżka jest szersza od rozstawu ramion,
  // ale wisi pod ich końcami
  const koniec = os(rA, 'otw:0', 5, 8);
  const ly = w('lyzka', koniec, 8, lyzka);
  {   // łyżka poziomo, ostrzem do przodu, dnem w dół: przód dna (lokalnie +x) z przodu, na wysokości tyłu dna i pod osią
    const L = lyzka.dl * M, przodDna = () => m.wSwiecie(ly, { p: [L, 0, -1.5 * M + 5], n: [0, 0, 1] }).p, tylDna = () => m.wSwiecie(ly, { p: [-9, 0, -1.5 * M + 5], n: [0, 0, 1] }).p;
    const otw = () => P(ly, 'otw'), ocena = () => Math.abs(przodDna()[2] - tylDna()[2]) + (przodDna()[0] < tylDna()[0] ? 0 : 1000) + (przodDna()[2] < otw()[2] ? 0 : 1000);
    if (kolo360(katem(ly), ocena) > 1) { ly.lustro = !ly.lustro; m.zmiana(); if (kolo360(katem(ly), ocena) > 1) throw new Error('łyżka nie staje poziomo'); }
  }
  m.ustawLuz(ly, false);
  const rB = sciana('belka', koniec, kNaOsi(koniec, Y(12)), 'otw:0', { dl: 13 });
  if (kolo360(katem(rB), () => odl2(xz(rB, 'otw:12'), xz(rA, 'otw:12'))) > 0.5) throw new Error('ramię B nie staje równo z ramieniem A');

  // ---- podnoszenie ----
  // dźwignia: belka na oś (ramię 1) na osi korby, w płaszczyźnie 16; łącznik (belka 7, płaszczyzna 14) od jej otworu
  // do ramienia B, 6 modułów przed osią obrotu (otwór 6)
  const dz = w('belka-z-osia', G, 16, { dl: 2 });
  const wezel = przeciecie(xz(G, 'poz:0'), 1 * M, xz(rB, 'otw:6'), 6 * M);
  if (!wezel) throw new Error('łącznik nie sięga od dźwigni do ramienia');
  kolo360(katem(G), () => odl2(xz(dz, 'otw:1'), wezel[1]));
  const lacz = m.dodaj('belka', strona('belka', dz, 'otw:1', { dl: 7 }, -zn), { dl: 7 }); m.ustawLuz(lacz, true);
  if (celuj(lacz, 'otw:6', xz(rB, 'otw:6')) > 0.5) throw new Error('łącznik nie trafia w ramię');
  spnijStyk(lacz, 'otw:6', rB, 'otw:6');
  new Mechanika(m).przelicz();

  // ---- kabina ----
  // dwa łączniki kątowe przypięte na sztywno od środka do tylnych słupków ram (otwór 15, 5 modułów w górę), otworem
  // bocznym do przodu i w górę; na nich belka 9 w poprzek, na niej belka T (noga do przodu, w płaszczyźnie 8), a na jej
  // nodze kabina — nad pojemnikiem
  const wspornik = (rama, znak) => {
    const e = m.dodaj('lacznik-katowy', strona('lacznik-katowy', rama, otwor(rama, 15, 5), {}, znak)); m.ustawLuz(e, false);
    for (let i = 0; i < 4 && !(P(e, 'bok')[0] < X(14.5) && Math.abs(m.wSwiecie(e, m.zaczep(e, 'bok')).n[2]) > 0.99); i++) m.obroc(e);
    if (!(P(e, 'bok')[0] < X(14.5))) throw new Error('wspornik kabiny nie staje do przodu');
    return e;
  };
  const wA = wspornik(RA, zn), wB = wspornik(RB, -zn);
  const poprzeczka = przypnij('belka', wA, 'bok', { dl: 9 }, 1, e => ['otw:0', 'otw:8'].some(q => obok(P(e, q), P(wB, 'bok'))));
  spnijStyk(poprzeczka, ['otw:0', 'otw:8'].find(q => obok(P(poprzeczka, q), P(wB, 'bok'))), wB, 'bok');
  const pop6 = m.zaczepy(poprzeczka).filter(q => q.grupa === 'otw').map(q => q.id).find(q => Math.abs(P(poprzeczka, q)[1] - Y(6)) < 2);
  const Tk = przypnij('belka-t', poprzeczka, pop6, {}, 1, e => kolki(e) >= 2 && Math.abs(P(e, 'otw:1')[1] - Y(8)) < 2 && P(e, 'noga:2')[0] < P(e, 'otw:1')[0] - M);
  const przodKab = e => m.wSwiecie(e, { p: [kab.rozmiar * M / 2, 0, M], n: [0, 0, 1] }).p[0];
  przypnij('kabina', Tk, 'noga:1', kab, 1, e => kolki(e) >= 2 && przodKab(e) < sr(e));

  // ---- zawieszenie: wahliwa tylna oś ----
  // poprzeczna oś przez tylne słupki ram (otwór 15, 2 moduły w górę); nie kręci się — trzyma ją cienka belka z otworem
  // krzyżowym, przypięta na sztywno od zewnątrz do ramy A (okrągłym otworem moduł w górę, krzyżowym na osi)
  const pB = { dl: 2, konce: 'krzyzowe' }, bc = m.dodaj('belka-cienka', strona('belka-cienka', RA, otwor(RA, 15, 1), pB, -zn), pB);
  m.ustawLuz(bc, false);
  const naOsiT = () => { const q = P(bc, 'krzyz:1'); return Math.abs(q[0] - X(15)) < 1 && Math.abs(q[2] - 2 * M) < 1; };
  for (let i = 0; i < 4 && !naOsiT(); i++) m.obroc(bc);
  if (!naOsiT()) throw new Error('cienka belka nie trafia krzyżem w otwór ramy');
  const osT = os(bc, 'krzyz:1', 12, 7.5);
  osWahliwa({ m, naOsi, kNaOsi, spnijStyk }, { os: osT, yS: Y(8.5), zn: Math.sign(X(14) - X(0)), kola: [Y(-7.5), Y(23.5)].map(y => [y, kolo]) });
  new Mechanika(m).przelicz();

  // ---- silnik ----
  // silnik przypięty czołem do ściany A od środka (kołki w otworach 2 i 4), wyjściem na oś silnika (otwór 3)
  const idS = osS.id;
  if (!m.silnikNaOs(m.el(idS), { rozmiar: 'sredni', moc: 30 })) throw new Error('silnik nie mieści się na osi silnika');
  new Mechanika(m).przelicz();
};

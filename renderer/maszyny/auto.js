// Auto z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie, ikona
// i buduj (zob. spis.js).
//
// Podwozie: dwie ściany z belek 15, osiem modułów od siebie (A w y = 0, B w y = 8), spięte tylną osią. Otwory ścian
// liczone od przodu (0) do tyłu (14):
//   0     — od środka obu ścian narożniki; ich pionowe otwory moduł przed ścianami niosą leżącą belkę poprzeczną
//   1…9   — pojemnik na baterie przypięty dwoma kołkami do ściany A od środka, nisko między osiami
//   11    — silnik przypięty czołem do ściany A od środka; jego oś wychodzi przez ścianę A na zewnątrz
//   14    — tylna oś z kołami
// Napęd: silnik → zębatka na jego osi za ścianą A → zębatka na tylnej osi → tylne koła.
// Skręt: kierownica na pionowej kolumnie (otwór 4 belki poprzecznej) → zębatka 8 → zębatka 24 na pionowym sworzniu
// (otwór 2) → sworzeń obraca dwa łączniki prostopadłe (jeden nad drugim), a z nimi całą przednią oś z kołami
// i amortyzatorami (skręt całej osi: zwrotnic w katalogu nie ma, a listwy zębatej program nie umie jeszcze zazębić bez
// ostrzeżenia). Otwory łączników leżą wzdłuż auta, moduł obok sworznia — dokładnie w osi auta.
// Zawieszenie (4.12.2026, z prawdziwych części): wahliwa przednia oś z dwoma amortyzatorami 6,5 (731c01). Na obu
// łącznikach wspornik z trzech pionowych belek 3 (każda na dwóch kołkach), który przenosi słupek (belka 9, pionowo)
// o trzy warstwy do przodu — przed zębatkę sworznia i belkę poprzeczną, o które nie może zahaczyć przy skręcie. Na
// słupku, moduł nad łącznikiem, jednym kołkiem (luźno) belka osi 7 w poprzek auta; na jej końcach kostki narożne,
// a w ich bocznych otworach przednia oś, dwa moduły przed belką. Na górze słupka poprzeczka (belka 5), sześć modułów
// nad belką osi; amortyzatory stoją pionowo od otworów belki osi dwa moduły od środka do końców poprzeczki. Oś kołysze
// się na boki wokół kołka (do ok. ±12°, tyle pozwala skok amortyzatorów) i skręca razem ze sworzniem z całym
// zawieszeniem; tylna oś z napędem jest sztywna. Przednia oś leży na wysokości tylnej, więc koła są takie same.
// Kierownica stoi wyżej niż dawniej (nad poprzeczką z amortyzatorami).
import { Mechanika } from '../mechanika.js';


export const nazwa = 'Auto';
export const rodzaj = 'jezdzi';
export const zasilanie = 'bateria';
// auto z boku: duże tylne koło, mniejsze przednie, nadwozie z kierownicą
export const ikona = [
  ['circle', { cx: 20, cy: 19, r: 5 }], ['circle', { cx: 7, cy: 20, r: 4 }],
  ['path', { d: 'M2 15h24v-4H13l-2-3H6l-2 3H2z' }], ['path', { d: 'M7 8V4M4 4h6' }],
];

const M = 20;

export const buduj = ({ m, na, naOsi, sciana, strona, silnikNa, kNaOsi, spnijStyk, wybor }) => {
  // ---- odmiany ----
  const [dT, opona] = wybor([[88, 'terenowa'], [96, 'terenowa'], [80, 'szosowa'], [88, 'balonowa']], [88, 'terenowa']);
  const dP = dT;                                                        // przednia oś na wysokości tylnej: te same koła
  const felga = wybor(['dziurki', 'szprychy', 'gwiazda', 'pelna'], 'gwiazda');
  const [zS, zT] = wybor([[24, 24], [8, 40], [24, 24]], [24, 24]);     // zębatka na osi silnika i na tylnej osi (3 moduły)
  const silnik = wybor(['sredni', 'sredni', 'l'], 'sredni');
  const kier = wybor(['mala', 'duza'], 'duza');
  const [zK, zSw] = [8, 24];                                           // zębatka kolumny kierownicy i sworznia (2 moduły): kierownica kręci trzy razy dalej niż koła

  // ---- pomocnicy ----
  const P = (e, zid, st) => m.wSwiecie(e, m.zaczep(e, zid), st).p;
  const kolki = e => m.elementy.filter(x => x.nalezy === e.id).map(x => x.zaczepRodzica);
  const blisko = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])) < 1;
  // Y świata w połówkach modułu: ściana A w 0, ściana B w 16 (znak ustalamy po zbudowaniu tylnej osi)
  const A = na('belka', null, null, { dl: 15 });
  const xA = i => P(A, 'otw:' + i)[0];
  let zn = 1;
  const Y = h => h * 10 * zn;
  // oś w otworze otw części r, której środek leży w h
  const os = (r, otw, dl, h) => {
    const o = na('os', r, otw, { dlugosc: dl });
    for (let w = 0; w <= 12; w = w > 0 ? -w : 1 - w) { m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - Y(h)) < 0.5) return o; }
    throw new Error(`oś w otworze ${otw} nie staje środkiem w ${h}`);
  };
  const w = (typ, o, h, par) => naOsi(typ, o, kNaOsi(o, Y(h)), par);
  // część typ przypięta do otworu zid rodzica r, ustawiona tak, żeby ok(e) — próbuje obu stron i czterech obrotów
  const ustawiona = (typ, r, zid, par, ok, o = {}) => {
    for (const mj of m.miejsca(typ, null, par).filter(x => x.el === r && x.z.id === zid && (o.strona === undefined || !!x.strona))) {
      const e = m.dodaj(typ, mj, par); if (o.luz !== undefined) m.ustawLuz(e, o.luz);
      for (let i = 0; i < 4; i++) { if (ok(e)) return e; m.obroc(e); if (o.luz !== undefined) m.ustawLuz(e, o.luz); }
      m.usun(e.id);
    }
    throw new Error(`${typ} nie staje przy ${r.typ} ${zid}`);
  };

  // ---- podwozie ----
  // tylna oś: tu ustalamy, w którą stronę świata stoi ściana B
  const T0 = na('os', A, 'otw:14', { dlugosc: 16 });
  m.ustawParametr(T0, 'wysun', 6); zn = Math.sign(m.uklad().get(T0.id).m[13]) || 1; m.usun(T0.id);
  const tyl = os(A, 'otw:14', 16, 8);
  const B = sciana('belka', tyl, kNaOsi(tyl, Y(16)), 'otw:14', { dl: 15 });
  if (Math.abs(P(B, 'otw:0')[0] - xA(0)) > 1) { B.kat = 180; m.zmiana(); }
  if (Math.abs(P(B, 'otw:0')[0] - xA(0)) > 1) throw new Error('ściana B nie stoi równo z A');

  // pojemnik na baterie: od środka ściany A, otworami 4 i 6, nisko (spód przy spodzie ścian)
  const batOk = e => { const b = m.pudlo(e); return kolki(e).length === 2 && b.max[2] > 60 && Math.abs((b.min[0] + b.max[0]) / 2 - xA(5)) < 1 && Math.sign((b.min[1] + b.max[1]) / 2) === zn; };
  let bat = null;
  for (const i of [4, 6, 2, 8]) { try { bat = ustawiona('bateria-aaa', A, 'otw:' + i, undefined, batOk); break; } catch (e) { /* następny otwór */ } }
  if (!bat) throw new Error('pojemnik nie staje między osiami');

  // silnik: czołem do ściany A od środka, wyjściem na otwór 11; oś silnika wychodzi przez ścianę na zewnątrz
  const sil = silnikNa(A, 'otw:11', 'otw:10', zn, { rozmiar: silnik, moc: 30 });
  // oś silnika: od wyjścia przez ścianę A do zębatki tuż za nią (kończy się na zębatce, nie sięga koła)
  let osS = null;
  for (const dl of [2, 3]) { const o = na('os', sil, 'wyjscie', { dlugosc: dl }); for (let v = -3; v <= 3 && !osS; v++) { m.ustawParametr(o, 'wysun', v); try { w('zebatka', o, -2, { zeby: zS }); } catch (e) { continue; } if (m.uwagi().size === 0) osS = o; else m.usun(m.dzieci(o.id).find(x => x.typ === 'zebatka').id); } if (osS) break; m.usun(o.id); }
  if (!osS) throw new Error('oś silnika nie wychodzi za ścianę');
  w('zebatka', tyl, -2, { zeby: zT });
  w('tulejka', tyl, 18);
  const kolo = d => ({ srednica: d, szer: 2, opona, felga });
  for (const h of [-5, 21]) w('kolo', tyl, h, kolo(dT));

  // ---- przód: belka poprzeczna na narożnikach ----
  const pion = (e, zid) => Math.abs(m.wSwiecie(e, m.zaczep(e, zid)).n[2]) > 0.99;
  // narożnik od środka ściany: jeden z jego otworów (bok albo poprzek) pionowo, moduł przed ścianą; drugie ramię do góry
  const pionowy = (e, y) => ['bok', 'poprzek'].find(z => pion(e, z) && blisko(P(e, z), [xA(0) - M, Y(y), 0]));
  const narA = ustawiona('naroznik', A, 'otw:0', undefined, e => pionowy(e, 2) && m.pudlo(e).max[2] > 20, { strona: true, luz: false });
  const narB = ustawiona('naroznik', B, 'otw:0', undefined, e => pionowy(e, 14) && m.pudlo(e).max[2] > 20, { strona: true, luz: false });
  // belka 7 leży na narożnikach (z wierzchu): otwór 0 nad narożnikiem A, otwór 6 nad narożnikiem B
  const nad = (e, zid, q) => { const p = P(e, zid); return Math.abs(p[0] - q[0]) < 1 && Math.abs(p[1] - q[1]) < 1 && p[2] > q[2] + 10; };
  const pB = P(narB, pionowy(narB, 14));
  const poprz = ustawiona('belka', narA, pionowy(narA, 2), { dl: 7 }, e => nad(e, 'otw:6', pB), { strona: true, luz: false });
  const yP = i => P(poprz, 'otw:' + i)[1];

  // ---- skręt ----
  // sworzeń: pionowa oś w środkowym otworze belki poprzecznej; pod belką łącznik prostopadły trzyma przednią oś,
  // nad belką zębatka. Kolumna kierownicy stoi w otworze 5 belki (dwa moduły dalej), jej zębatka kręci zębatką sworznia.
  const zP = P(poprz, 'otw:3')[2];
  const pionowa = (otw, dl, zSr) => {   // pionowa oś w otworze belki poprzecznej, środkiem na wysokości zSr
    const o = na('os', poprz, otw, { dlugosc: dl });
    for (let v = -10; v <= 10; v++) { m.ustawParametr(o, "wysun", v); if (Math.abs(m.uklad().get(o.id).m[14] - zSr) < 1) return o; }
    throw new Error('pionowa oś w ' + otw + ' nie staje');
  };
  const naWys = (o, z) => { const mo = m.uklad().get(o.id).m; return Math.round((z - mo[14]) / (mo[6] * 10)); };   // miejsce na pionowej osi na wysokości z
  const sw = pionowa('otw:2', 5, zP - M);
  // dwa łączniki prostopadłe na sworzniu, jeden nad drugim (dwa i trzy moduły pod belką poprzeczną): ich otwory leżą
  // poziomo wzdłuż auta, w osi auta (y = 4) — sworzeń stoi moduł obok środka, łącznik wraca na środek
  const lacznik = z => {
    const l = naOsi('lacznik-prostopadly', sw, naWys(sw, z));
    for (let i = 0; i < 4; i++) { const n = m.wSwiecie(l, m.zaczep(l, 'bok')).n; if (Math.abs(n[0]) > 0.99 && Math.abs(P(l, 'bok')[1] - Y(8)) < 1) break; m.obroc(l); }
    if (Math.abs(m.wSwiecie(l, m.zaczep(l, 'bok')).n[0]) < 0.99 || Math.abs(P(l, 'bok')[1] - Y(8)) > 1) throw new Error('łącznik skrętu nie staje otworem wzdłuż auta');
    return l;
  };
  const lacz = lacznik(zP - 2 * M), lacz2 = lacznik(zP - 3 * M);
  // Wahliwa przednia oś z dwoma amortyzatorami (zob. opis na górze pliku). Wszystko skręca razem ze sworzniem.
  const fr = Math.sign(xA(0) - xA(14));   // przód auta wzdłuż x
  const xL = P(lacz, 'bok')[0], zL = P(lacz, 'bok')[2], yC = Y(8);
  const tu = (e, zid, k, z) => blisko(P(e, zid), [xL + fr * k * M, yC, z]);   // otwór k warstw przed łącznikiem, w osi auta, na wysokości z
  // wspornik: trzy pionowe belki 3 jedna przed drugą, każda na dwóch kołkach (pierwsza na obu łącznikach) — przenoszą
  // słupek o trzy warstwy do przodu, przed zębatkę sworznia i belkę poprzeczną, których nie może dotknąć przy skręcie
  const w1 = ustawiona('belka', lacz, 'bok', { dl: 3 }, e => { e.zaczep = 'otw:0'; m.zmiana(); m.kolki(e); return tu(e, 'otw:0', 1, zL) && tu(e, 'otw:1', 1, zL - M); }, { strona: true, luz: false });
  spnijStyk(w1, 'otw:1', lacz2, 'bok');
  const w2 = ustawiona('belka', w1, 'otw:0', { dl: 3 }, e => { e.zaczep = 'otw:0'; m.zmiana(); m.kolki(e); return tu(e, 'otw:0', 2, zL) && tu(e, 'otw:2', 2, zL - 2 * M) && kolki(e).length === 2; }, { strona: true, luz: false });
  // słupek: belka 9 na dwóch dolnych otworach na wsporniku, w górę
  const slupek = ustawiona('belka', w2, 'otw:1', { dl: 9 }, e => { e.zaczep = 'otw:0'; m.zmiana(); m.kolki(e); return tu(e, 'otw:0', 3, zL - M) && tu(e, 'otw:8', 3, zL + 7 * M) && kolki(e).length === 2; }, { strona: true, luz: false });
  // belka osi: belka 7 w poprzek, środkiem (otwór 3) jednym kołkiem luźno w otworze 2 słupka (moduł nad łącznikiem),
  // od przodu, poziomo — na wysokości tylnej osi
  const zO = zL + M;
  const bel = ustawiona('belka', slupek, 'otw:2', { dl: 7 }, e => { e.zaczep = 'otw:3'; m.zmiana(); m.kolki(e); return tu(e, 'otw:3', 4, zO) && Math.abs(P(e, 'otw:0')[2] - zO) < 1 && Math.abs(P(e, 'otw:6')[2] - zO) < 1; }, { strona: true, luz: true });
  bel.kat = 0; m.zmiana();
  if (Math.abs(P(bel, 'otw:0')[2] - zO) > 1 || Math.abs(P(bel, 'otw:6')[2] - zO) > 1) throw new Error('belka przedniej osi nie leży poziomo');
  // poprzeczka: belka 5 na sztywno w górnym otworze słupka, od przodu, poziomo — sześć modułów nad belką osi
  const pop = ustawiona('belka', slupek, 'otw:8', { dl: 5 }, e => { e.zaczep = 'otw:2'; m.zmiana(); m.kolki(e); return tu(e, 'otw:2', 4, zO + 6 * M) && Math.abs(P(e, 'otw:0')[2] - (zO + 6 * M)) < 1 && Math.abs(P(e, 'otw:4')[2] - (zO + 6 * M)) < 1; }, { strona: true, luz: false });
  // amortyzatory: pionowo, cylinder na otworze 1 albo 5 belki osi (od przodu), oko tłoczyska spięte z końcem poprzeczki
  // nad nim (od przodu). Cylinder na belce, nie na ramie: zob. amortyzujNaRamieniu. Pionowo, bo skośna część, która skręca
  // razem z kołami, świeci w programie na czerwono już przy małym skręcie (ostrzeżenia liczone z pudełek)
  for (const zp of ['otw:0', 'otw:4']) {
    const yp = P(pop, zp)[1], zb = Math.abs(P(bel, 'otw:1')[1] - yp) < Math.abs(P(bel, 'otw:5')[1] - yp) ? 'otw:1' : 'otw:5';
    amortyzujNaRamieniu({ m }, { ramie: bel, otworRamienia: zb, rama: pop, otworRamy: zp, zn: fr });
  }
  // kostki narożne na końcach belki osi (od przodu), a w ich bocznych otworach przednia oś — dwa moduły przed belką
  const xW = P(bel, 'otw:3')[0];
  const narozne = [0, 6].map(i => {
    const y0 = P(bel, 'otw:' + i)[1], zew = Math.sign(y0 - yC), cel = [xW + 2 * fr * M, y0 + zew * M, zO];
    return ustawiona('naroznik', bel, 'otw:' + i, undefined, e => { e.zaczep = 'poprzek'; m.zmiana(); m.kolki(e); return kolki(e).length === 1 && blisko(P(e, 'bok'), cel) && Math.abs(m.wSwiecie(e, m.zaczep(e, 'bok')).n[1]) > 0.99; }, { strona: true, luz: false });
  });
  // przednia oś w kostkach narożnych: środek w osi auta (y = 4), koła tak jak z tyłu
  const przod = (() => {
    const o = na('os', narozne[0], 'bok', { dlugosc: 16 });
    for (let v = -12; v <= 12; v++) { m.ustawParametr(o, 'wysun', v); if (Math.abs(m.uklad().get(o.id).m[13] - Y(8)) < 0.5) return o; }
    throw new Error('przednia oś nie staje środkiem');
  })();
  for (const h of [-6, 22]) w('kolo', przod, h, kolo(dP));          // z przodu szerzej: koła mają miejsce na skręt
  const zG = zP + M;                                                    // zębatki tuż nad belką poprzeczną
  naOsi('zebatka', sw, naWys(sw, zG), { zeby: zSw });
  const kol = pionowa('otw:4', 8, zP + 3.5 * M);   // kierownica nad pojemnikiem, ponad słupkiem amortyzatorów
  naOsi('zebatka', kol, naWys(kol, zG), { zeby: zK });
  naOsi('kierownica', kol, naWys(kol, zP + 7 * M), { rozmiar: kier });
  new Mechanika(m).przelicz();
};

// Amortyzator odwrotnie niż w amortyzuj (amortyzator.js): cylinder siedzi na luźnej belce (ramie), a oko tłoczyska jest
// spięte z otworem ramy. Tak samo prawdziwy (amortyzator LEGO można wpiąć w obie strony), a potrzebny jeździe: jazda
// (jazda.js) bierze za swobodę zawieszenia wirnik zespołu z największą liczbą punktów, które na nim wiszą. Tu rama
// amortyzatorów wisi na sworzniu skrętu, który trafia do tego samego zespołu — z cylindrami na ramie wygrywał sworzeń
// i w jeździe „uginał się” skręt, a belka osi stała. Z cylindrami na belce ich punkty liczą się do belki.
// Sprawdzenia jak w amortyzuj: pętla się domyka, tłoczysko w skoku, nic w nic nie wchodzi, belka wychyla się w obie
// strony; inaczej cofa zmiany i rzuca błąd. zn — znak x „na zewnątrz” (strona otworów z amortyzatorem i tłoczyskiem).
function amortyzujNaRamieniu({ m }, { ramie, otworRamienia, rama, otworRamy, zn, rozmiar = 'r65' }) {
  const stan = m.elementy.map(e => [e, e.kat, e.suw]), dodane = [];
  const cofnij = blad => {
    for (const e of dodane.reverse()) if (m.el(e.id)) m.usun(e.id);
    for (const [e, k, s] of stan) { e.kat = k; if (s === undefined) delete e.suw; else e.suw = s; }
    m.zmiana(); throw new Error('amortyzator: ' + blad);
  };
  const P = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p;
  const mjA = m.miejsca('amortyzator', null, { rozmiar }).filter(x => x.el === ramie && x.z.id === otworRamienia && x.strona).sort((a, b) => (m.wSwiecie(ramie, b.z, b.strona).p[0] - m.wSwiecie(ramie, a.z, a.strona).p[0]) * zn)[0];
  if (!mjA) cofnij(`brak miejsca na amortyzator w ${otworRamienia}`);
  const am = m.dodaj('amortyzator', mjA, { rozmiar }); dodane.push(am); m.ustawLuz(am, true);
  // od razu w stronę otworu ramy (pętla domyka się tylko z bliskiego ustawienia)
  const cel = P(rama, otworRamy); let naj = -2, k0 = 0;
  for (let k = 0; k < 360; k += 5) { am.kat = k; m.zmiana(); const a = P(am, 'ucho'), t = P(am, 'tor'), d = t.map((v, i) => v - a[i]), c = cel.map((v, i) => v - a[i]), cos = (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]) / Math.hypot(...d) / Math.hypot(...c); if (cos > naj) { naj = cos; k0 = k; } }
  am.kat = k0; m.zmiana();
  const tl = m.dodaj('tloczysko', m.miejsca('tloczysko').find(x => x.el === am)); if (!tl) cofnij('brak tłoczyska'); dodane.push(tl);
  // spięcie: oko tłoczyska z otworem ramy, te końce, które leżą najbliżej siebie
  let para = null;
  for (const A of m.otworyDoSpiecia(tl)) for (const B of m.otworyDoSpiecia(rama).filter(x => x.z.id === otworRamy)) { const d = Math.hypot(...A.p.map((v, i) => v - B.p[i])); if (!para || d < para.d) para = { A, B, d }; }
  if (!para || !m.spnij(para.A, para.B)) cofnij(`nie da się spiąć tłoczyska z ${otworRamy} ramy`);
  const mech = new Mechanika(m); mech.przelicz();
  const w = mech.wirnik(tl.id), g = w && w.z ? w.z.skok / 2 : 0;
  if (mech.konflikty.length) cofnij('pętla się nie domyka');
  if (!w || Math.abs(tl.suw || 0) > g - 1) cofnij(`tłoczysko poza skokiem (${Math.round(tl.suw || 0)})`);
  for (const e of [am, tl]) if (m.uwagi().has(e.id)) cofnij('amortyzator w coś wchodzi');
  const wr = mech.wirnik(ramie.id), s0 = tl.suw || 0, ruch = [3, -6].map(d => { const ok = mech.krec(wr, d); return ok && Math.abs((tl.suw || 0) - s0) > 0.5; });
  mech.krec(wr, 3);
  if (!ruch[0] || !ruch[1]) cofnij('ramię nie ugina się w obie strony');
  return { amortyzator: am, tloczysko: tl };
}

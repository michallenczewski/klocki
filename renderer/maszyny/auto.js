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
// (otwór 2) → sworzeń obraca łącznik prostopadły, a z nim całą przednią oś z kołami (skręt całej osi: zwrotnic
// w katalogu nie ma, a listwy zębatej program nie umie jeszcze zazębić bez ostrzeżenia). Otwór łącznika leży wzdłuż
// auta, moduł obok sworznia — dokładnie w osi auta.
// Zawieszenie (4.12.2026): wahliwa przednia oś. Do otworu łącznika od przodu przypięty jest jednym kołkiem wahacz 5
// (w poprzek auta, sprężyna trzyma go poziomo); na jego końcach kostki narożne, a w ich bocznych otworach przednia oś,
// dwa moduły przed wahaczem. Oś kołysze się na boki wokół kołka (jak przednia oś ciągnika) i skręca razem ze
// sworzniem; tylna oś z napędem jest sztywna, więc wszystkie cztery koła zostają na nierównej ziemi. Przednia oś
// wisi moduł niżej od tylnej (pod narożnikami), więc przednie koła są o 16 mm mniejsze.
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

export const buduj = ({ m, na, naOsi, sciana, strona, silnikNa, kNaOsi, wybor }) => {
  // ---- odmiany ----
  const [dT, opona] = wybor([[88, 'terenowa'], [96, 'terenowa'], [80, 'szosowa'], [88, 'balonowa']], [88, 'terenowa']);
  const dP = dT - 16;                                                   // przednia oś moduł niżej: koło o 8 mm mniejszym promieniu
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
    for (let v = -6; v <= 6; v++) { m.ustawParametr(o, 'wysun', v); if (Math.abs(m.uklad().get(o.id).m[14] - zSr) < 1) return o; }
    throw new Error('pionowa oś w ' + otw + ' nie staje');
  };
  const naWys = (o, z) => { const mo = m.uklad().get(o.id).m; return Math.round((z - mo[14]) / (mo[6] * 10)); };   // miejsce na pionowej osi na wysokości z
  const sw = pionowa('otw:2', 4, zP - M / 2);
  const lacz = naOsi('lacznik-prostopadly', sw, naWys(sw, zP - 2 * M));
  // otwór łącznika poziomo wzdłuż auta, w osi auta (y = 4): sworzeń stoi moduł obok środka, łącznik wraca na środek
  for (let i = 0; i < 4; i++) { const n = m.wSwiecie(lacz, m.zaczep(lacz, 'bok')).n; if (Math.abs(n[0]) > 0.99 && Math.abs(P(lacz, 'bok')[1] - Y(8)) < 1) break; m.obroc(lacz); }
  if (Math.abs(m.wSwiecie(lacz, m.zaczep(lacz, 'bok')).n[0]) < 0.99 || Math.abs(P(lacz, 'bok')[1] - Y(8)) > 1) throw new Error('łącznik skrętu nie staje otworem wzdłuż auta');
  // Wahliwa przednia oś: wahacz 5 w poprzek auta, przypięty środkiem jednym kołkiem do łącznika od przodu, kołysze się
  // na boki (sprężyna trzyma go poziomo) i skręca razem ze sworzniem. Na jego końcach kostki narożne, a w ich bocznych
  // otworach przednia oś — dwa moduły przed wahaczem, na jego wysokości.
  const fr = Math.sign(xA(0) - xA(14));   // przód auta wzdłuż x
  const zL = P(lacz, 'bok')[2], xW = P(lacz, 'bok')[0] + fr * M;
  const mjW = m.miejsca('wahacz', null, { dl: 5 }).filter(q => q.el === lacz && q.z.id === 'bok' && q.strona).sort((a, b) => (m.wSwiecie(lacz, b.z, b.strona).p[0] - m.wSwiecie(lacz, a.z, a.strona).p[0]) * fr)[0];
  if (!mjW) throw new Error('brak miejsca na wahacz przedniej osi');
  const wah = m.dodaj('wahacz', mjW, { dl: 5 }); wah.zaczep = 'otw:2'; m.zmiana(); m.ustawLuz(wah, true);
  let naj = Infinity, k0 = 0; for (const k of [0, 90, 180, 270]) { wah.kat = k; m.zmiana(); const o = Math.abs(P(wah, 'otw:0')[2] - zL) + Math.abs(P(wah, 'otw:4')[2] - zL); if (o < naj) { naj = o; k0 = k; } }
  wah.kat = k0; m.zmiana();
  if (naj > 1 || Math.abs(P(wah, 'otw:2')[0] - xW) > 1) throw new Error('wahacz przedniej osi nie leży poziomo przed łącznikiem');
  const narozne = [0, 4].map(i => {
    const y0 = P(wah, 'otw:' + i)[1], zew = Math.sign(y0 - Y(8)), cel = [xW + 2 * fr * M, y0 + zew * M, zL];
    return ustawiona('naroznik', wah, 'otw:' + i, undefined, e => { e.zaczep = 'poprzek'; m.zmiana(); m.kolki(e); return kolki(e).length === 1 && blisko(P(e, 'bok'), cel) && Math.abs(m.wSwiecie(e, m.zaczep(e, 'bok')).n[1]) > 0.99; }, { strona: true, luz: false });
  });
  // przednia oś w kostkach narożnych: środek w osi auta (y = 4), koła tak jak z tyłu
  const przod = (() => {
    const o = na('os', narozne[0], 'bok', { dlugosc: 16 });
    for (let v = -8; v <= 8; v++) { m.ustawParametr(o, 'wysun', v); if (Math.abs(m.uklad().get(o.id).m[13] - Y(8)) < 0.5) return o; }
    throw new Error('przednia oś nie staje środkiem');
  })();
  for (const h of [-6, 22]) w('kolo', przod, h, kolo(dP));          // z przodu szerzej: koła mają miejsce na skręt
  const zG = zP + M;                                                    // zębatki tuż nad belką poprzeczną
  naOsi('zebatka', sw, naWys(sw, zG), { zeby: zSw });
  const kol = pionowa('otw:4', 6, zP + 2.5 * M);   // kierownica nad pojemnikiem
  naOsi('zebatka', kol, naWys(kol, zG), { zeby: zK });
  naOsi('kierownica', kol, naWys(kol, zP + 5 * M), { rozmiar: kier });
  new Mechanika(m).przelicz();
};

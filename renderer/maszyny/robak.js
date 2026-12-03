// Robak z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie, ikona
// i buduj (zob. spis.js).
//
// Trzy segmenty w rzędzie: ogon, tułów i głowa. Tułów to dwie ramy 7 × 11 pięć modułów od siebie, a między nimi, nisko,
// pojemnik na baterie (kołki w dolnym rzędzie ramy A, otwory 4 i 6). Tułów stoi na płozach — dolnych krawędziach ram.
// Głowa i ogon to pary długich belek (przed ramą A i za ramą B), połączone z tułowiem dźwigniami: każda belka wisi na
// korbie w górnym rogu ramy i na wahaczu w dolnym rzędzie (otwory 2 i 8). Korba, wahacz, belka i rama tworzą czworobok,
// więc koniec segmentu zatacza pętlę: sięga do przodu nad ziemią, opada, odpycha się do tyłu i podnosi.
// Napęd: silnik przypięty czołem do ramy A kręci osią w środku górnego rzędu. Na niej dwie zębatki 24 — za ramą A i przed
// ramą B — a każda przez zębatki 8 (24 → 8 → 8 → 24) kręci wały korb obu końców. Zębatek w rzędzie jest siedem, więc wały
// głowy i ogona kręcą się w tę samą stronę.
// Chód (jak gąsienica miernikowca): głowa i ogon są swoimi odbiciami i chodzą razem — naraz opierają się o ziemię,
// unoszą tułów z płóz i przesuwają go do przodu; potem razem się podnoszą i sięgają dalej, a tułów siada na płozach.
// Dlaczego nie na kółkach: w próbie jazdy kręci się tylko to, co napędza silnik, a każdy styk z ziemią ma to samo tarcie.
// Robak, który tylko rozciąga się i ściąga po płaskim, w takiej fizyce drepcze w miejscu — prawdziwy na wolnych kółkach
// też, bo kółko nie odróżnia przodu od tyłu (trzeba by zapadki). Dlatego segmenty się podnoszą, a tułów stoi na płozach.
// Belek segmentu nie spinamy osią w poprzek: luźna oś kręciłaby się sama, bez napędu (próba to wytyka).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Robak';
export const rodzaj = 'chodzi';
export const zasilanie = 'bateria';
// robak z boku: tułów, a z przodu i z tyłu segmenty opadające do ziemi
export const ikona = [['rect', { x: 9, y: 8, width: 10, height: 8, rx: 2 }], ['path', { d: 'M9 10L3 20M19 10l6 10' }], ['path', { d: 'M2 21h3M23 21h3' }],
  ['circle', { cx: 14, cy: 12, r: 1.5 }]];

export const buduj = ({ m, na, naOsi, sciana, strona, spnijStyk, celuj, przeciecie, xz, kNaOsi, wybor }) => {
  // Segment: belka na czopie korby otworem pN, kolano 4 moduły dalej (na wahaczu 5 w dolnym rzędzie ramy, dwa moduły do
  // środka od rogu), stopa na końcu. Odmiany: belka 9 albo 11 (dłuższa sięga w głąb, nad ramę — jak dźwignia), silnik M
  // albo L.
  const [dlN, pN, kn] = wybor([[9, 1, 5], [9, 1, 5], [11, 3, 7]], [9, 1, 5]), kw = 4;
  const silnik = wybor(['sredni', 'sredni', 'l'], 'sredni');
  const rama = { rozmiar: 'r7x11' };
  const Y = h => h * 10;   // Y świata w połówkach modułu (rama A w 0, rama B w 10)
  // oś w otworze zid części r, której środek leży w h
  const os = (r, zid, dl, h) => {
    const o = na('os', r, zid, { dlugosc: dl });
    for (let w = -2 * dl; w <= 2 * dl; w++) { m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - Y(h)) < 0.5) return o; }
    throw new Error(`oś w ${zid} nie staje środkiem w ${h}`);
  };
  const w = (typ, o, h, par, opc) => naOsi(typ, o, kNaOsi(o, Y(h)), par, opc);
  const A = na('rama', null, null, rama);
  // oś silnika w środku górnego rzędu: od ramy A do ramy B (silnik wydłuży ją na zewnątrz)
  const osS = os(A, 'bok:5:1', 6, 5);
  const B = sciana('rama', osS, kNaOsi(osS, Y(10)), 'bok:5:1', rama);
  const rowno = () => ['bok:0:0', 'bok:10:1'].every(z => Math.hypot(xz(A, z)[0] - xz(B, z)[0], xz(A, z)[1] - xz(B, z)[1]) < 1);
  if (!rowno()) { B.kat = 180; m.zmiana(); }
  if (!rowno()) throw new Error('rama B nie stoi równo z ramą A');
  // otwór ramy B, który leży naprzeciw otworu zid ramy A
  const naprzeciw = zid => { const p = xz(A, zid), z = m.zaczepy(B).find(z => z.grupa === 'bok' && Math.hypot(xz(B, z.id)[0] - p[0], xz(B, z.id)[1] - p[1]) < 1); if (!z) throw new Error('brak otworu B przy ' + zid); return z.id; };

  // pojemnik na baterie: nisko, między ramami, na kołkach w dolnym rzędzie ramy A
  const bat = m.dodaj('bateria-aaa', strona('bateria-aaa', A, 'bok:4:0', {}, 1), {});
  for (let i = 0; i < 4 && !(Math.abs((m.pudlo(bat).min[0] + m.pudlo(bat).max[0]) / 2) < 1 && m.pudlo(bat).min[2] < -60); i++) m.obroc(bat);
  if (m.pudlo(bat).min[2] > -60 || m.pudlo(bat).max[1] > Y(10) || m.pudlo(bat).min[1] < 0) throw new Error('pojemnik nie leży między ramami');
  // pojemnik trzymają kołki w otworach 4 i 6; otwory 2 i 8 zostają na osie wahaczy
  for (const k of m.elementy.filter(x => x.nalezy === bat.id)) if (/^bok:[28]:0$/.test(k.zaczepRodzica)) { k.zaczepRodzica = 'bok:6:0'; m.zmiana(); }
  if (m.elementy.filter(x => x.nalezy === bat.id).map(x => x.zaczepRodzica).sort().join() !== 'bok:4:0,bok:6:0') throw new Error('pojemnik nie trzyma się na kołkach w otworach 4 i 6');

  // rząd zębatek za ramą A (płaszczyzna 2) i przed ramą B (8): 24 na osi silnika, 8 na osiach pośrednich (otwory 2, 3, 7, 8)
  // i 24 na wałach korb (otwory 0 i 10). Duże zębatki stoją tam, gdzie nie sięgają występy na pojemniku.
  w('zebatka', osS, 2, { zeby: 24 }); w('zebatka', osS, 8, { zeby: 24 });
  for (const i of [2, 3, 7, 8]) { w('zebatka', os(A, `bok:${i}:1`, 2, 1), 2, { zeby: 8 }); w('zebatka', os(B, naprzeciw(`bok:${i}:1`), 2, 9), 8, { zeby: 8 }); }
  // wały korb (zębatka w środku, korba na zewnątrz ramy) i osie wahaczy w dolnym rzędzie (otwory 1 i 9) na obu końcach
  const konce = [[0, 2], [10, 8]].map(([i, iw]) => {
    const walA = os(A, `bok:${i}:1`, 3, 0), walB = os(B, naprzeciw(`bok:${i}:1`), 3, 10);
    w('zebatka', walA, 2, { zeby: 24 }); w('zebatka', walB, 8, { zeby: 24 });
    const wA = os(A, `bok:${iw}:0`, 2, -1), wB = os(B, naprzeciw(`bok:${iw}:0`), 2, 11);
    return { walA, walB, wA, wB, x: xz(A, `bok:${i}:1`)[0] };
  });
  new Mechanika(m).przelicz();
  for (const k of konce) k.korby = { A: w('belka-z-osia', k.walA, -2, { dl: 2 }), B: w('belka-z-osia', k.walB, 12, { dl: 2 }) };
  // Fazy: korby ogona celują w −X, korby głowy 60° dalej (−120°) — wtedy stopa głowy jest w każdej chwili odbiciem
  // stopy ogona, więc oba segmenty naraz stają na ziemi i naraz się podnoszą (sprawdzone na torach stóp). Obie belki
  // jednego segmentu stoją dokładnie tak samo — chodzą razem. Korbę obracamy o ćwierć obrotu na krzyżu, a wał — o całe zęby
  // zębatki 24 (15°), żeby rząd zębatek dalej pasował.
  const kier = kr => { const a = xz(kr, 'otw:1'), b = xz(kr, 'piasta'); return Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI; };
  const roz = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);
  const ustawWal = (wal, kr, cel, tol) => {
    for (let i = 0; i < 4 && roz(kier(kr), cel) > 46; i++) m.obroc(kr);
    for (let i = 0; i < 24 && roz(kier(kr), cel) > tol; i++) { wal.kat = ((wal.kat || 0) + 15) % 360; m.zmiana(); }
  };
  for (const k of konce) {
    const cel = k.x < 0 ? 180 : kier(konce[0].korby.A) + 60;
    ustawWal(k.walA, k.korby.A, cel, 7.6); new Mechanika(m).przelicz();
    ustawWal(k.walB, k.korby.B, kier(k.korby.A), 0.5); new Mechanika(m).przelicz();
  }
  const fazy = () => roz(kier(konce[0].korby.A), 180) < 8 && roz(kier(konce[1].korby.A), kier(konce[0].korby.A) + 60) < 1 && konce.every(k => roz(kier(k.korby.A), kier(k.korby.B)) < 0.5);
  if (!fazy()) throw new Error('korby nie stają tak, jak trzeba: ' + konce.map(k => [kier(k.korby.A), kier(k.korby.B)].map(Math.round).join('/')).join(' '));

  // belka segmentu: na czopie korby (otwór 1), wahacz na osi w dolnym rzędzie, kolano na zewnątrz korpusu
  const belka = (kr, wahOs, hK, hN, hT, zn) => {
    const czop = na('os', kr, 'otw:1', { dlugosc: 3 });
    { const y = v => { m.ustawParametr(czop, 'wysun', v * 2); return (m.wSwiecie(czop, m.zaczep(czop, 'poz:0')).p[1] - Y(hK)) * Math.sign(hN - hK); }; if (y(1) < y(-1)) y(-1); }
    const n = w('belka', czop, hN, { dl: dlN }); n.zaczep = 'otw:' + pN; m.zmiana();
    const wa = w('belka', wahOs, hK, { dl: kw + 1 });
    const kolano = (przeciecie(xz(czop, 'poz:0'), (kn - pN) * 20, xz(wahOs, 'poz:0'), kw * 20) || []).sort((a, b) => (a[0] - b[0]) * zn)[0];
    if (!kolano) throw new Error('segment nie sięga wahacza');
    celuj(n, 'otw:' + kn, kolano); celuj(wa, 'otw:' + kw, kolano);
    spnijStyk(wa, 'otw:' + kw, n, 'otw:' + kn);
    if (xz(n, 'otw:' + (dlN - 1))[1] > -40) throw new Error('segment nie sięga stopą do ziemi');
    w('tulejka', czop, hT);   // trzyma belkę na czopie
    return n;
  };
  for (const k of konce) {
    const zn = k.x < 0 ? 1 : -1;   // kolano i stopa po stronie mniejszego (ogon) albo większego X (głowa)
    belka(k.korby.A, k.wA, -2, -4, -6, zn); belka(k.korby.B, k.wB, 12, 14, 16, zn);
  }
  if (!fazy()) throw new Error('spinanie segmentów przestawiło korby');

  // silnik przypięty czołem do ramy A, na zewnątrz korpusu, wyjściem na środkową oś górnego rzędu
  const e = m.silnikNaOs(m.el(osS.id), { rozmiar: silnik, moc: 30 });
  if (!e) throw new Error('silnik nie mieści się przy ramie A');
  if (m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p[1] > 0) throw new Error('silnik stanął w tułowiu');
  new Mechanika(m).przelicz();
};

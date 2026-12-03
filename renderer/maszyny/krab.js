// Krab z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie, ikona
// i buduj (zob. spis.js).
//
// Korpus: dwie ramy 7 × 11 stoją pięć modułów od siebie (Y: rama A w 0, rama B w 10 połówkach modułu). Między nimi,
// nisko, w dolnym rzędzie ramy A siedzi pojemnik na baterie (na kołkach) — wypełnia środek korpusu i nie sięga górnego
// rzędu. Krab idzie bokiem: nogi są na obu końcach korpusu (X), po trzy na koniec — przed ramą A, między ramami i za
// ramą B. Każda noga to czworobok: korba w górnym rogu ramy, krótki wahacz obracający się luźno w końcu ramy dwa moduły
// pod środkiem i noga, która wychodzi na zewnątrz i w dół, jak u kraba.
// Napęd: silnik przypięty czołem do ramy A (z tyłu kraba) kręci osią w środku górnego rzędu. Na niej dwie zębatki 24 —
// tuż za ramą A i tuż przed ramą B — a każda przez zębatki 8 (24 → 8 → 8 → 24 na wale korby) kręci wały obu końców.
// Zębatek w rzędzie jest siedem, więc wały lewego i prawego końca kręcą się w tę samą stronę; duże zębatki stoją tam,
// gdzie nie sięgają występy na pojemniku.
// Chód: trójkami. Korby przed i za ramami stoją w jedną stronę, środkowe naprzeciw; prawy koniec jest odbiciem lewego,
// więc nogi „przód i tył po lewej + środek po prawej” stawiają stopy razem, a reszta pół obrotu później.
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Krab';
export const rodzaj = 'chodzi';
export const zasilanie = 'bateria';
// krab z góry: płaski korpus, szczypce z przodu, nogi rozstawione na boki
export const ikona = [['rect', { x: 8, y: 11, width: 12, height: 8, rx: 3 }], ['path', { d: 'M8 13l-5-3M8 15H3M8 17l-5 3M20 13l5-3M20 15h5M20 17l5 3' }],
  ['path', { d: 'M11 11L9 6l3 1M17 11l2-5-3 1' }]];

export const buduj = ({ m, na, naOsi, sciana, strona, spnijStyk, celuj, przeciecie, xz, kNaOsi, wybor }) => {
  // Odmiany: szczypce albo bez nich, silnik M albo L. Nogi mają jeden wymiar: dłuższe albo z kolanem dalej od korpusu
  // stawiają stopy tak daleko na boki, że krab przy lądowaniu podskakuje i przewraca się (próba jazdy).
  const [dlN, kn, kw, wah] = [9, 5, 2, 'konce2'];   // noga 9 z kolanem w otworze 5, wahacz 3 w otworze ramy 2 moduły pod środkiem
  const szczypce = wybor([2, 2, 3, 0], 2);   // długość szczypiec w modułach (0: bez)
  const silnik = szczypce ? wybor(['sredni', 'sredni', 'l'], 'sredni') : 'sredni';   // silnik M albo L (dłuższy, trochę wolniejszy; bez szczypiec krab z nim się przewraca)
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

  // rząd zębatek za ramą A (płaszczyzna 2) i przed ramą B (8): 24 na osi silnika, 8 na osiach pośrednich (otwory 2, 3,
  // 7, 8) i 24 na wałach korb (otwory 0 i 10)
  w('zebatka', osS, 2, { zeby: 24 }); w('zebatka', osS, 8, { zeby: 24 });
  for (const i of [2, 3, 7, 8]) { w('zebatka', os(A, `bok:${i}:1`, 2, 1), 2, { zeby: 8 }); w('zebatka', os(B, naprzeciw(`bok:${i}:1`), 2, 9), 8, { zeby: 8 }); }
  // wały korb i osie wahaczy na obu końcach. Wał od strony A: korba przed ramą (−2), zębatka (2), korba środkowej nogi (4)
  // — kończy się na niej, bo środkowa noga chodzi tuż za nią. Wał od strony B: zębatka (8), korba za ramą (12).
  const zidW = i => `${wah}:${i ? 1 : 0}:0`;   // wahacz: otwór w końcu ramy
  const konce = [0, 10].map(i => {
    const walA = os(A, `bok:${i}:1`, 4, 1), walB = os(B, naprzeciw(`bok:${i}:1`), 3, 10);
    w('zebatka', walA, 2, { zeby: 24 }); w('zebatka', walB, 8, { zeby: 24 });
    const wA = os(A, zidW(i), 4, 1), wB = os(B, m.zaczepy(B).find(z => z.grupa === wah && Math.hypot(xz(B, z.id)[0] - xz(A, zidW(i))[0], xz(B, z.id)[1] - xz(A, zidW(i))[1]) < 1).id, 2, 11);
    return { i, walA, walB, wA, wB, x: xz(A, `bok:${i}:1`)[0] };
  });
  new Mechanika(m).przelicz();

  // korby: na końcu lewym i prawym przed ramą A (−2), w środku (4) i za ramą B (12)
  for (const k of konce) {
    k.korby = { A: w('belka-z-osia', k.walA, -2, { dl: 2 }), S: w('belka-z-osia', k.walA, 4, { dl: 2 }), B: w('belka-z-osia', k.walB, 12, { dl: 2 }) };
  }
  // Fazy: korby przed i za ramami celują w −X, środkowe w +X (zob. opis u góry). Korbę obracamy o ćwierć obrotu na krzyżu,
  // a wał — o całe zęby zębatki 24 (15°), żeby rząd zębatek dalej pasował.
  const kier = kr => { const a = xz(kr, 'otw:1'), b = xz(kr, 'piasta'); return Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI; };
  const blad = (kr, cel) => Math.abs((((kier(kr) - cel) % 360) + 540) % 360 - 180);
  const ustawWal = (wal, kr, cel) => {
    for (let i = 0; i < 4 && blad(kr, cel) > 46; i++) m.obroc(kr);
    for (let i = 0; i < 24 && blad(kr, cel) > 7.6; i++) { wal.kat = ((wal.kat || 0) + 15) % 360; m.zmiana(); }
  };
  for (const k of konce) {
    ustawWal(k.walA, k.korby.A, 180); ustawWal(k.walB, k.korby.B, 180);
    for (let i = 0; i < 4 && blad(k.korby.S, 0) > 46; i++) m.obroc(k.korby.S);
  }
  new Mechanika(m).przelicz();
  const fazy = () => konce.every(k => blad(k.korby.A, 180) < 8 && blad(k.korby.B, 180) < 8 && blad(k.korby.S, 0) < 8);
  if (!fazy()) throw new Error('korby nie stają tak, jak trzeba: ' + konce.map(k => [kier(k.korby.A), kier(k.korby.S), kier(k.korby.B)].map(Math.round).join('/')).join(' '));

  // nogi: noga na czopie korby, wahacz na osi w końcu ramy, kolano na zewnątrz korpusu
  const noga = (kr, wahOs, hK, hN, hT, zn) => {
    const ile = hT ? 3 : 2, czop = na('os', kr, 'otw:1', { dlugosc: ile });
    { const y = v => { m.ustawParametr(czop, 'wysun', v * (ile - 1)); return (m.wSwiecie(czop, m.zaczep(czop, 'poz:0')).p[1] - Y(hK)) * Math.sign(hN - hK); }; if (y(1) < y(-1)) y(-1); }
    const n = w('belka', czop, hN, { dl: dlN }), wa = w('belka', wahOs, hK, { dl: kw + 1 });
    const kolano = (przeciecie(xz(czop, 'poz:0'), kn * 20, xz(wahOs, 'poz:0'), kw * 20) || []).sort((a, b) => (a[0] - b[0]) * zn)[0];
    if (!kolano) throw new Error('noga nie sięga wahacza');
    celuj(n, 'otw:' + kn, kolano); celuj(wa, 'otw:' + kw, kolano);
    spnijStyk(wa, 'otw:' + kw, n, 'otw:' + kn);
    if (xz(n, 'otw:' + (dlN - 1))[1] > -40) throw new Error('noga nie stoi stopą w dół');
    if (hT) w('tulejka', czop, hT);   // trzyma nogę na czopie
  };
  for (const k of konce) {
    const zn = k.x < 0 ? 1 : -1;   // kolano i stopa po stronie mniejszego (lewy koniec) albo większego X
    noga(k.korby.A, k.wA, -2, -4, -6, zn);
    noga(k.korby.S, k.wA, 4, 6, 0, zn);
    noga(k.korby.B, k.wB, 12, 14, 16, zn);
  }
  if (!fazy()) throw new Error('spinanie nóg przestawiło korby');

  // Szczypce z przodu (przed ramą B), na stałe: dwie belki 5 jedna na drugiej, przypięte poziomo do dolnego rzędu ramy B
  // (otwory 3 i 7), na końcach drugiej szczypce wysunięte w lewo i w prawo, nisko, pod korbami nóg.
  const przypnij = (typ, mj, par, dobrze) => {
    const e = m.dodaj(typ, mj, par), wl = m.zaczepy(e).filter(z => z.typ === 'okragly' && (z.rola === 'podstawa' || typ === 'belka')).map(z => z.id);
    for (const zid of wl) for (let o = 0; o < 4; o++) {
      e.zaczep = zid; e.obrot = o; delete e.luz; m.zmiana(); m.kolki(e);
      if (m.elementy.filter(x => x.nalezy === e.id).length === 2 && dobrze(e)) return e;
    }
    throw new Error(`${typ} nie staje na swoim miejscu`);
  };
  if (szczypce) {
    const x7 = xz(A, 'bok:7:0')[0], par = { rodzaj: 'szczypce', dl: szczypce };
    const belka1 = przypnij('belka', strona('belka', B, naprzeciw('bok:3:0'), { dl: 5 }, 1), { dl: 5 }, b => m.pudlo(b).max[2] - m.pudlo(b).min[2] < 25 && [0, 4].some(i => Math.abs(xz(b, 'otw:' + i)[0] - x7) < 1));
    // druga belka na pierwszej: szczypce wychodzą płaszczyznę dalej niż nogi przed ramą B, więc ich nie zaczepiają
    const belka = przypnij('belka', strona('belka', belka1, 'otw:0', { dl: 5 }, 1), { dl: 5 }, b => m.pudlo(b).max[2] - m.pudlo(b).min[2] < 25 && [0, 4].some(i => Math.abs(xz(b, 'otw:' + i)[0] - x7) < 1));
    const pb = m.pudlo(belka);
    for (const zid of ['otw:0', 'otw:4']) {
      const zn = Math.sign(xz(belka, zid)[0]);   // szczypce na zewnątrz: w stronę swojego końca korpusu
      przypnij('chwytak', strona('chwytak', belka, zid, par, 1), par, c => (zn < 0 ? pb.min[0] - m.pudlo(c).min[0] : m.pudlo(c).max[0] - pb.max[0]) > 20 && !m.uwagi().has(c.id));
    }
  }

  // silnik przypięty czołem do ramy A, na zewnątrz korpusu (z tyłu kraba), wyjściem na środkową oś górnego rzędu
  const e = m.silnikNaOs(m.el(osS.id), { rozmiar: silnik, moc: 30 });
  if (!e) throw new Error('silnik nie mieści się przy ramie A');
  if (m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p[1] > 0) throw new Error('silnik stanął w korpusie');
  new Mechanika(m).przelicz();
};

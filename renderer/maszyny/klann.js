// Koń Klanna — maszyna z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy, spis.js).
//
// Tułów: dwie ramy 7 × 11 stojące pionowo, spięte osią korby (górny środek) i dwiema osiami w dolnych rogach. Między
// ramami, nisko, stoi pojemnik na baterie przypięty kołkami do dolnego rzędu jednej ramy; nad nim, w górnym rzędzie,
// silnik przypięty czołem do ramy A. Napęd: silnik → zębatka 8 (przed ramą A) → zębatka 40 na osi korby, która
// przechodzi przez cały tułów i z obu stron kończy się korbą. Pięć obrotów silnika to jeden krok nóg.
// Nogi: po każdej stronie dwie nogi typu Klanna na jednym czopie korby — przednia i jej odbicie z tyłu. Każda noga to
// cztery belki: łącznik na czopie (A–B–C), dolne ramię kołyszące się na osi w rogu ramy (oś–B), górne ramię (oś–D)
// i sama noga (D–C–stopa). Wszystkie otwory i długości są na rastrze modułu; stopa zatacza „D”: długi płaski spód
// i wysokie uniesienie. Druga strona chodzi pół obrotu za pierwszą.
// Belki leżą w płaszczyznach dobranych tak, żeby w żadnej dwie się nie spotkały i żeby osie ramion ich nie zahaczały.
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Koń Klanna';
export const rodzaj = 'chodzi';
export const zasilanie = 'bateria';
// tułów z pojemnikiem i dwie zgięte nogi wysoko uniesione
export const ikona = [['rect', { x: 8, y: 5, width: 12, height: 8, rx: 1.5 }], ['circle', { cx: 14, cy: 7, r: 1.2 }],
  ['path', { d: 'M18 9l5 2-6 12M10 9l-5 2 6 12' }], ['path', { d: 'M14 7l6 4M14 7l-6 4' }]];

// Odmiany nóg (moduły, korba w (0, 0), oś z w górę): promień korby r; osie ramion Q1 (dolne ramię, do węzła B)
// i Q2 (górne ramię, do węzła D) w otworach ramy; łącznik: A — B co a, C dalej o c; noga: D — C co d, stopa dalej o f.
// sb, sd: która gałąź przecięcia przy kącie 0. Płaszczyzny (1 = tuż za korbą) dla nogi przedniej i tylnej (odbicia).
// Każdą sprawdzono w ruchu: tor stopy, kolizje w płaszczyznach, próba chodu.
const NOGI = {
  // dolne ramię w dolnym rzędzie ramy, górne w dolnym rogu; korba 2, stopa unosi się o 3,7 modułu
  krok: { g: { r: 2, Q1: [4, -6], Q2: [5, -5], a: 7, c: 3, q1: 4, d: 6, f: 4, q2: 8, sb: 0, sd: 1 },
    pl: [{ M: 3, R1: 2, L: 2, R2: 1 }, { M: 4, R1: 3, L: 3, R2: 2 }] },
  // ramiona w górnym rogu i w dolnym rzędzie ramy; stopa zatacza kroplę prawie 4 moduły wysoką. Chodzi pewnie tylko
  // z silnikiem za osią korby (z silnikiem z przodu przewraca się na nos).
  wysoka: { g: { r: 2, Q1: [3, -6], Q2: [5, 0], a: 6, c: 4, q1: 4, d: 8, f: 3, q2: 6, sb: 0, sd: 1 },
    pl: [{ M: 1, R1: 2, L: 2, R2: 3 }, { M: 3, R1: 2, L: 2, R2: 1 }], silnik: -3 },
  // oba ramiona w dolnym rogu ramy; korba 1, długa noga
  dluga: { g: { r: 1, Q1: [5, -6], Q2: [5, -4], a: 7, c: 4, q1: 6, d: 1, f: 9, q2: 7, sb: 0, sd: 1 },
    pl: [{ M: 3, R1: 2, L: 2, R2: 1 }, { M: 4, R1: 3, L: 3, R2: 2 }] },
};

const przeciecia = (p, rp, q, rq) => { const dx = q[0] - p[0], dz = q[1] - p[1], D = Math.hypot(dx, dz); if (!D || D > rp + rq + 1e-6 || D < Math.abs(rp - rq) - 1e-6) return null; const t = (rp * rp - rq * rq + D * D) / (2 * D), h = Math.sqrt(Math.max(0, rp * rp - t * t)), s = [p[0] + dx / D * t, p[1] + dz / D * t]; return [[s[0] - dz / D * h, s[1] + dx / D * h], [s[0] + dz / D * h, s[1] - dx / D * h]]; };
const blizej = (l, p) => (Math.hypot(l[0][0] - p[0], l[0][1] - p[1]) <= Math.hypot(l[1][0] - p[0], l[1][1] - p[1]) ? l[0] : l[1]);
const wzdluz = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
// węzły nogi przy czopie A; ref — węzły z sąsiedniego kąta (wybór gałęzi przecięć)
function wezly(g, A, ref) {
  const rb = przeciecia(A, g.a, g.Q1, g.q1); if (!rb) return null;
  const B = ref ? blizej(rb, ref.B) : rb[g.sb], C = wzdluz(A, B, (g.a + g.c) / g.a);
  const rd = przeciecia(C, g.d, g.Q2, g.q2); if (!rd) return null;
  const D = ref ? blizej(rd, ref.D) : rd[g.sd];
  return { A, B, C, D, F: wzdluz(D, C, (g.d + g.f) / g.d) };
}
// tor nogi co 5° od kąta 0 (ciągłe gałęzie)
function tor(g) { const out = []; let ref = null; for (let k = 0; k < 72; k++) { const t = k * Math.PI / 36, w = wezly(g, [g.r * Math.cos(t), g.r * Math.sin(t)], ref); if (!w) throw new Error('noga Klanna nie domyka się przy ' + k * 5 + '°'); out.push(w); ref = w; } return out; }
const DL = [2, 3, 5, 7, 9, 11, 13, 15];

export const buduj = ({ m, na, naOsi, sciana, strona, celuj, xz, spnijStyk, kNaOsi, wybor }) => {
  const odm = NOGI[wybor(['krok', 'krok', 'wysoka', 'dluga'], 'krok')], g = odm.g;
  const szer = 8;                                     // odstęp ram (moduły): silnik ma 6, belki w poprzek 9
  const faza = 180;                                   // druga strona pół obrotu za pierwszą (przy ćwierci obrotu kuleje)
  const xSil = odm.silnik || wybor([-3, 3], -3);      // silnik za osią korby albo przed nią (górny rząd ramy)
  const bat = wybor(['B', 'A'], 'B');                 // do której ramy przypięty jest pojemnik
  const otwSil = 'bok:' + (5 + xSil) + ':1';

  // oś w otworze zid części r, długości dl, ze środkiem w module y świata (wzdłuż osi Y)
  const osW = (r, zid, dl, y) => {
    const o = na('os', r, zid, { dlugosc: dl });
    for (let w = -12; w <= 12; w++) { m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - y * 20) < 1) return o; }
    throw new Error(`oś w ${zid} nie staje środkiem w ${y}`);
  };
  // część na osi w płaszczyźnie y (moduły świata)
  const wsun = (typ, o, y, par) => naOsi(typ, o, kNaOsi(o, y * 20), par);
  const ramaA = na('rama', null, null, { rozmiar: 'r7x11' });
  // oś korby przez obie ramy: od korby przed ramą A (−2) do korby za ramą B (szer + 1)
  const osO = osW(ramaA, 'bok:5:1', szer + 4, (szer - 1) / 2);
  const ramaB = sciana('rama', osO, kNaOsi(osO, szer * 20), 'bok:5:1', { rozmiar: 'r7x11' });
  for (const zid of ['bok:0:0', 'bok:10:1', 'konce2:1:1']) if (Math.hypot(...[0, 1].map(i => xz(ramaA, zid)[i] - xz(ramaB, zid)[i])) > 1) { ramaB.kat = 180; m.zmiana(); break; }
  for (const zid of ['bok:0:0', 'bok:10:1', 'konce2:1:1']) if (Math.hypot(...[0, 1].map(i => xz(ramaA, zid)[i] - xz(ramaB, zid)[i])) > 1) throw new Error('rama B nie stoi równo z ramą A');
  // z przodu i z tyłu tułowia belka w poprzek: kołkiem w poprzecznym otworze ramy A i spięta z ramą B
  for (const zid of ['poprzek:0', 'poprzek:1']) {
    const zx = Math.sign(xz(ramaA, zid)[0] - xz(ramaA, 'bok:5:0')[0]), mj = m.miejsca('belka', null, { dl: szer + 1 }).filter(x => x.el === ramaA && x.z.id === zid && x.strona).sort((a, b) => (m.wSwiecie(ramaA, b.z, b.strona).p[0] - m.wSwiecie(ramaA, a.z, a.strona).p[0]) * zx)[0];
    if (!mj) throw new Error('brak miejsca na belkę w poprzek');
    const b = m.dodaj('belka', mj, { dl: szer + 1 });
    const cel = xz(ramaB, zid), dobrze = () => { const p = m.wSwiecie(b, m.zaczep(b, 'otw:' + szer)).p, q = m.wSwiecie(ramaB, m.zaczep(ramaB, zid)).p; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 30; };
    m.ustawLuz(b, true);
    for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(b);
    if (!dobrze()) { b.kat = 0; m.zmiana(); }
    let ok = false; for (let k = 0; k < 360 && !ok; k += 90) { b.kat = k; m.zmiana(); ok = dobrze() && Math.abs(xz(b, 'otw:' + szer)[1] - cel[1]) < 1; }
    if (!ok) throw new Error('belka w poprzek nie sięga ramy B');
    spnijStyk(b, 'otw:' + szer, ramaB, zid);
  }

  // korby (belki z osią) przed ramą A i za ramą B; druga o faza stopni dalej (mierzymy, nie zgadujemy)
  const korby = [wsun('belka-z-osia', osO, -2, { dl: g.r + 1 }), wsun('belka-z-osia', osO, szer + 1, { dl: g.r + 1 })];
  const kier = kr => { const a = xz(kr, 'otw:' + g.r), b = xz(kr, 'piasta'); return Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI; };
  const roznica = () => ((Math.round(kier(korby[1]) - kier(korby[0])) % 360) + 360) % 360;
  for (let i = 0; i < 4 && roznica() !== faza; i++) m.obroc(korby[1]);
  if (roznica() !== faza) throw new Error('druga korba nie staje o ' + faza + '° za pierwszą');

  const O = xz(osO, 'poz:0'), sciezka = tor(g);
  // belka pręta: otwory węzłów (zapas — gdy belka jest dłuższa niż potrzeba — przed pierwszym węzłem)
  const belka = wez => { const mx = Math.max(...Object.values(wez)), dl = DL.find(d => d >= mx + 1), o = {}; for (const [k, v] of Object.entries(wez)) o[k] = 'otw:' + (v + dl - 1 - mx); return { dl, o }; };
  const PR = {
    M: belka(g.c > 0 ? { A: 0, B: g.a, C: g.a + g.c } : { A: 0, C: g.a + g.c, B: g.a }),
    R1: belka({ Q1: 0, B: g.q1 }), L: belka({ D: 0, C: g.d, F: g.d + g.f }), R2: belka({ Q2: 0, D: g.q2 }),
  };
  // strona: rama, kierunek na zewnątrz (−1 przed ramą A, 1 za ramą B), płaszczyzna korby
  const strona2 = (rama, zn, yK, korba) => {
    const pl = n => yK + zn * n, maks = Math.max(...odm.pl.flatMap(p => Object.values(p)));
    const czop = osW(korba, 'otw:' + g.r, maks + 2, yK + zn * (maks + 1) / 2);
    odm.pl.forEach((P, i) => {
      const sx = i ? -1 : 1, doNogi = p => [(p[0] - O[0]) / 20 * sx, (p[1] - O[1]) / 20], doSwiata = p => [O[0] + p[0] * 20 * sx, O[1] + p[1] * 20];
      // osie ramion: w otworze ramy, od ramy do płaszczyzny ramienia
      const otw = q => { const x = O[0] + q[0] * 20 * sx, z = O[1] + q[1] * 20; const zid = m.zaczepy(rama).find(t => { const p = xz(rama, t.id); return Math.hypot(p[0] - x, p[1] - z) < 1; }); if (!zid) throw new Error('w ramie nie ma otworu w ' + q); return zid.id; };
      const y0 = zn < 0 ? 0 : szer, osQ = (q, n) => osW(rama, otw(q), Math.abs(pl(n) - y0) + 1, (pl(n) + y0) / 2);
      const q1 = osQ(g.Q1, P.R1), q2 = osQ(g.Q2, P.R2);
      // węzły przy obecnym położeniu czopa (gałąź z toru przy najbliższym kącie)
      const A = doNogi(xz(czop, 'poz:0')), k = Math.round(((Math.atan2(A[1], A[0]) * 180 / Math.PI + 360) % 360) / 5) % 72;
      const w = wezly(g, A, sciezka[k]); if (!w) throw new Error('noga nie domyka się');
      const cz = {};
      const celuj2 = (n, wezel) => { const brak = celuj(cz[n], PR[n].o[wezel], doSwiata(w[wezel])); if (brak > 0.5) throw new Error(`pręt ${n} nie sięga do węzła ${wezel} (${brak.toFixed(1)})`); };
      const naOsiPret = (n, os, wezel, cel) => {
        cz[n] = naOsi('belka', os, kNaOsi(os, pl(P[n]) * 20), { dl: PR[n].dl });
        if (PR[n].o[wezel] !== 'otw:0') { cz[n].zaczep = PR[n].o[wezel]; m.zmiana(); }
        celuj2(n, cel);
      };
      naOsiPret('M', czop, 'A', 'B'); naOsiPret('R1', q1, 'Q1', 'B'); naOsiPret('R2', q2, 'Q2', 'D');
      // noga przypięta kołkiem do górnego ramienia w węźle D, po stronie swojej płaszczyzny
      { const z = m.zaczep(cz.R2, PR.R2.o.D), st = [1, -1].find(s => (m.wSwiecie(cz.R2, z, s).p[1] - m.wSwiecie(cz.R2, z).p[1]) * zn * (P.L - P.R2) > 0);
        cz.L = m.dodaj('belka', { el: cz.R2, z, strona: st }, { dl: PR.L.dl });
        if (PR.L.o.D !== 'otw:0') { cz.L.zaczep = PR.L.o.D; m.zmiana(); m.kolki(cz.L); }
        m.ustawLuz(cz.L, true); celuj2('L', 'C'); }
      for (const n of Object.keys(PR)) if (Math.abs(m.wSwiecie(cz[n], m.zaczep(cz[n], 'otw:0')).p[1] - pl(P[n]) * 20) > 1) throw new Error(`pręt ${n} nie leży w swojej płaszczyźnie`);
      spnijStyk(cz.L, PR.L.o.C, cz.M, PR.M.o.C);
      spnijStyk(cz.M, PR.M.o.B, cz.R1, PR.R1.o.B);
    });
    wsun('tulejka', czop, pl(maks + 1));   // trzyma łączniki na czopie
  };
  strona2(ramaA, -1, -2, korby[0]);
  strona2(ramaB, 1, szer + 1, korby[1]);

  // pojemnik na baterie: nisko między ramami, dwoma kołkami w dolnym rzędzie ramy (po osiach ramion, które zajmują
  // część otworów tego rzędu)
  { const rama = bat === 'B' ? ramaB : ramaA, zn = bat === 'B' ? -1 : 1, srodek = xz(ramaA, 'bok:5:0');
    const p = m.dodaj('bateria-aaa', strona('bateria-aaa', rama, 'bok:4:0', {}, zn));
    const dobrze = () => { const b = m.pudlo(p); return m.elementy.filter(e => e.nalezy === p.id).length >= 2 && Math.abs((b.min[0] + b.max[0]) / 2 - srodek[0]) < 1 && b.max[2] - b.min[2] > 80 && Math.abs(b.min[2] - (srodek[1] - 10)) < 2; };
    for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(p);
    if (!dobrze()) { m.zmienOtwor(p, 1); for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(p); }
    if (!dobrze()) throw new Error('pojemnik nie staje prosto na dnie tułowia'); }

  // napęd: zębatka 40 na osi korby przed ramą A, zębatka 8 na osi silnika (górny rząd ramy, 3 moduły od osi korby)
  wsun('zebatka', osO, -1, { zeby: 40 });
  const osS = osW(ramaA, otwSil, 3, 0);
  wsun('zebatka', osS, -1, { zeby: 8 });
  new Mechanika(m).przelicz();
  const e = m.silnikNaOs(osS, { rozmiar: 'sredni', moc: 30 }); if (!e) throw new Error('silnik nie mieści się w tułowiu');
  if (m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p[1] < 0) throw new Error('silnik stanął na zewnątrz tułowia');
  new Mechanika(m).przelicz();
};

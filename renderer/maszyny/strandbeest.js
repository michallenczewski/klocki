// Maszyna z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Noga Jansena';
export const rodzaj = 'chodzi';
// nogi Jansena: dwie nogi z trójkątów na jednej korbie
export const ikona = [['path', { d: 'M14 4l-9 6 6 5zM14 4l9 6-6 5z' }], ['path', { d: 'M11 15l-6 9 8-3zM17 15l6 9-8-3z' }], ['circle', { cx: 14, cy: 10, r: 1.5 }]];
export const buduj = (({ m, na, naOsi, celuj, xz, spnijStyk, sciana, wybor, naped }) => {
  // Cztery nogi Theo Jansena (Strandbeest): po dwie z każdej strony, jedna odbiciem drugiej na wspólnym czopie korby.
  // Dwie nogi na jednej osi przewracałyby się na bok, więc — jak u hobbystów — druga para chodzi po drugiej stronie,
  // pół (albo ćwierć) obrotu później. Wymiary nóg w modułach: „święte liczby” Jansena przeskalowane do korby 2 i zaokrąglone tak,
  // żeby stopa miała długi płaski spód toru: a 5, l 1 (otwory ramy 5 × 11), b 6, c 4, d 6, e 6, f 6, g 6, h 8, i 6, j 8, k 7.
  // Rama to skrzynka z dwóch ram 5 × 11 połączonych osiami; nogi chodzą na zewnątrz, a w środku skrzynki siedzi silnik
  // przypięty czołem do ramy A. Jego oś wychodzi przez ramę A i przez zębatkę pośrednią kręci zębatkę na osi korby
  // (płaszczyzna zębatek leży między ramą A a nogami). Ręcznie — korba albo pokrętło na osi zębatki pośredniej, w środku
  // skrzynki (oś silnika kończy się tuż za ramą A, więc korba ją mija).
  // Odmiany: przesunięcie drugiej pary (pół albo ćwierć obrotu), szerokość skrzynki, strona zębatki pośredniej, napęd ręczny.
  const W = { b: 6, c: 4, d: 6, e: 6, f: 6, g: 6, h: 8, i: 6, j: 8, k: 7 };
  const faza = wybor([180, 180, 90], 180);      // o ile stopni druga para jest za pierwszą
  const szer = wybor([7, 7, 8], 7);            // odstęp ram (moduły); silnik ma 6
  const bokPosr = wybor(['bok:2:0', 'bok:8:0'], 'bok:2:0');   // zębatka pośrednia z tyłu albo z przodu
  const reka = wybor([['korba', { rodzaj: 'raczka', dl: 2 }], ['korba', { rodzaj: 'raczka', dl: 3 }], ['korba', { rodzaj: 'raczka', dl: 4 }],
    ['pokretlo', { srednica: 3, uchwyt: 'raczka' }], ['pokretlo', { srednica: 4, uchwyt: 'karby' }], ['pokretlo', { srednica: 5, uchwyt: 'raczka' }]], ['korba', { rodzaj: 'raczka', dl: 2 }]);
  // pręt: od węzła, którym jest przypięty, do drugiego. Węzły: P czop korby, B stały punkt ramy, U górny, D boczny,
  // L dolny, G kolano, F stopa. Trójkąty b–d–e i g–h–i są z trzech belek (sztywne po spięciu).
  const PRETY = { j: 'PU', k: 'PL', b: 'BU', d: 'BD', c: 'BL', e: 'UD', f: 'DG', g: 'LG', i: 'LF', h: 'GF' };
  const SPIECIA = [['j', 'b', 'U'], ['e', 'd', 'D'], ['c', 'k', 'L'], ['f', 'g', 'G'], ['h', 'i', 'F']];
  // Płaszczyzny (1 = najbliżej ramy) dobrane tak, żeby w żadnej dwie belki się nie spotkały, a w każdym węźle belki leżały
  // w kolejnych płaszczyznach; rodzice: do której belki przypięty jest pręt, który nie siedzi na osi.
  const NOGI = [
    { strona: -1, os: 'konce:0:1', osDl: 4, warstwy: { j: 2, k: 4, b: 1, d: 2, c: 3, e: 3, f: 4, g: 5, i: 2, h: 3 }, rodzice: { e: 'j', f: 'e', g: 'k', i: 'c', h: 'f' } },
    { strona: 1, os: 'konce:1:1', osDl: 5, warstwy: { j: 3, k: 5, b: 2, d: 3, c: 4, e: 4, f: 2, g: 3, i: 2, h: 1 }, rodzice: { e: 'j', f: 'd', g: 'c', i: 'g', h: 'f' } },
  ];
  const ramaA = na('rama', null, null, { rozmiar: 'r5x11' });
  // część na osi w miejscu, które w świecie leży y modułów od środka ramy A
  const wsun = (typ, o, y, par) => { const k = m.wolneNaOsi(o, 1).find(x => Math.abs(m.wSwiecie(o, m.zaczep(o, 'poz:' + x)).p[1] - y * 20) < 1); if (k === undefined) throw new Error(`brak miejsca dla ${typ} w płaszczyźnie ${y}`); return naOsi(typ, o, k, par); };
  // oś, która wystaje z otworu tylko w stronę zn (wzdłuż Y świata)
  const wystaw = (o, ile, zn) => { const y = w => { m.ustawParametr(o, 'wysun', w * ile); return m.wSwiecie(o, m.zaczep(o, 'poz:0')).p[1] * zn; }; if (y(1) > y(-1)) y(1); return o; };
  // oś korby przez obie ramy: od korby przed ramą A (płaszczyzna −2) do korby za ramą B (szer + 1)
  const osO = na('os', ramaA, 'bok:5:1', { dlugosc: szer + 4 });
  { const L = szer + 4, y = w => { m.ustawParametr(osO, 'wysun', w); return m.wSwiecie(osO, m.zaczep(osO, 'poz:0')).p[1] / 10; };
    const w = [...Array(2 * L + 1).keys()].map(x => x - L).find(x => Math.abs(y(x) - (szer - 1)) < 0.1); if (w === undefined) throw new Error('oś korby nie sięga obu ram'); y(w); }
  const kB = [...Array(2 * (szer + 4) + 1).keys()].map(x => x - szer - 4).find(k => Math.abs(m.wSwiecie(osO, m.zaczep(osO, 'poz:' + k)).p[1] - szer * 20) < 1);
  const ramaB = sciana('rama', osO, kB, 'bok:5:1', { rozmiar: 'r5x11' });
  for (const zid of ['konce:0:1', 'bok:0:0', 'bok:10:0']) if (Math.hypot(...[0, 1].map(i => xz(ramaA, zid)[i] - xz(ramaB, zid)[i])) > 1) throw new Error('rama B nie stoi równo z ramą A');
  // ramy trzyma razem jeszcze druga oś: oś zębatki pośredniej w dolnym rzędzie (otwór 2 albo 8)
  const posr = na('os', ramaA, bokPosr, { dlugosc: szer + 2 });
  { const L = szer + 2, y = w => { m.ustawParametr(posr, 'wysun', w); return m.wSwiecie(posr, m.zaczep(posr, 'poz:0')).p[1] / 10; };
    const w = [...Array(2 * L + 1).keys()].map(x => x - L).find(x => Math.abs(y(x) - (szer - 1)) < 0.1); if (w === undefined) throw new Error('oś pośrednia nie sięga ramy B'); y(w); }
  // korby: przed ramą A (za płaszczyzną zębatek) i za ramą B; druga o faza stopni dalej (mierzymy, nie zgadujemy)
  const korby = [wsun('belka-z-osia', osO, -2, { dl: 3 }), wsun('belka-z-osia', osO, szer + 1, { dl: 3 })];
  const kier = kr => { const a = xz(kr, 'otw:2'), b = xz(kr, 'piasta'); return Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI; };
  const roznica = () => ((Math.round(kier(korby[1]) - kier(korby[0])) % 360) + 360) % 360;
  for (let i = 0; i < 4 && roznica() !== faza; i++) m.obroc(korby[1]);
  if (roznica() !== faza) throw new Error('druga korba nie staje o ' + faza + '° za pierwszą');
  // położenie węzłów jednej nogi dla czopa w punkcie P (moduły, początek w osi korby, B po lewej)
  const kola = (p, rp, q, rq) => { const dx = q[0] - p[0], dz = q[1] - p[1], D = Math.hypot(dx, dz), t = (rp * rp - rq * rq + D * D) / (2 * D), h = Math.sqrt(Math.max(0, rp * rp - t * t)), s = [p[0] + dx / D * t, p[1] + dz / D * t]; return [[s[0] - dz / D * h, s[1] + dx / D * h], [s[0] + dz / D * h, s[1] - dx / D * h]]; };
  const lewo = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]) > 0;
  const wezly = (P, B) => {
    let r = kola(P, W.j, B, W.b); const U = r[0][1] > r[1][1] ? r[0] : r[1];
    r = kola(B, W.d, U, W.e); const D = lewo(B, U, r[0]) ? r[0] : r[1];
    r = kola(P, W.k, B, W.c); const L = r[0][1] < r[1][1] ? r[0] : r[1];
    r = kola(D, W.f, L, W.g); const G = lewo(D, L, r[0]) ? r[1] : r[0];
    r = kola(G, W.h, L, W.i); const F = lewo(G, L, r[0]) ? r[1] : r[0];
    return { P, B, U, D, L, G, F };
  };
  const O = xz(osO, 'poz:0');
  // para nóg po jednej stronie: rama, kierunek (−1 przed ramą A, 1 za ramą B), y ramy i o ile płaszczyzn dalej zaczynają
  // się nogi (przed ramą A jest jeszcze płaszczyzna zębatek)
  const para = (rama, zn, y0, przes, korba) => {
    const pl = n => y0 + zn * (n + przes);
    const czop = wystaw(na('os', korba, 'otw:2', { dlugosc: 6 }), 5, zn);
    for (const noga of NOGI) {
      const osB = wystaw(na('os', rama, noga.os, { dlugosc: noga.osDl + przes }), noga.osDl + przes - 1, zn), s = noga.strona;
      // noga prawa to odbicie lewej: liczymy ją jak lewą i odbijamy z powrotem
      const doNogi = p => [(p[0] - O[0]) / 20 * -s, (p[1] - O[1]) / 20], doSwiata = p => [O[0] + p[0] * 20 * -s, O[1] + p[1] * 20];
      const cel = wezly(doNogi(xz(czop, 'poz:0')), doNogi(xz(osB, 'poz:0'))), cz = {};
      const otwor = (n, wezel) => (PRETY[n][0] === wezel ? 'otw:0' : 'otw:' + W[n]), belka = n => ({ dl: W[n] + 1 + W[n] % 2 });
      for (const n of Object.keys(PRETY)) {
        const r = noga.rodzice[n], w = noga.warstwy[n];
        if (!r) cz[n] = wsun('belka', PRETY[n][0] === 'P' ? czop : osB, pl(w), belka(n));
        else {   // przypięty jednym kołkiem do końca otworu rodzica od strony swojej płaszczyzny
          const z = m.zaczep(cz[r], otwor(r, PRETY[n][0])), st = [1, -1].find(x => (m.wSwiecie(cz[r], z, x).p[1] - m.wSwiecie(cz[r], z).p[1]) * zn * (w - noga.warstwy[r]) > 0);
          cz[n] = m.dodaj('belka', { el: cz[r], z, strona: st }, belka(n)); m.ustawLuz(cz[n], true);
        }
        if (Math.abs(m.wSwiecie(cz[n], m.zaczep(cz[n], 'otw:0')).p[1] - pl(w) * 20) > 1) throw new Error(`pręt ${n} nie leży w swojej płaszczyźnie`);
        const brak = celuj(cz[n], otwor(n, PRETY[n][1]), doSwiata(cel[PRETY[n][1]]));
        if (brak > 0.5) throw new Error(`pręt ${n} nie sięga do węzła ${PRETY[n][1]} (${brak.toFixed(1)})`);
      }
      for (const [a, b, wezel] of SPIECIA) spnijStyk(cz[a], otwor(a, wezel), cz[b], otwor(b, wezel));
    }
    wsun('tulejka', czop, pl(6));   // trzyma pręty na czopie
  };
  para(ramaA, -1, 0, 1, korby[0]);
  para(ramaB, 1, szer, 0, korby[1]);
  // płaszczyzna zębatek przed ramą A: mała zębatka 8 na osi silnika (dolny otwór ramy pod osią korby) kręci pośrednią
  // 40, a ta — zębatkę 40 na osi korby (pięć obrotów silnika na jeden krok nóg)
  wsun('zebatka', osO, -1, { zeby: 40 });
  wsun('zebatka', posr, -1, { zeby: 40 });
  const osS = na('os', ramaA, 'bok:5:0', { dlugosc: 3 });
  { const y = w => { m.ustawParametr(osS, 'wysun', w); return m.wSwiecie(osS, m.zaczep(osS, 'poz:0')).p[1] / 20; }; if (![-2, -1, 0, 1, 2].some(w => Math.abs(y(w)) < 0.01)) throw new Error('oś silnika nie siedzi w ramie'); }
  wsun('zebatka', osS, -1, { zeby: 8 });
  new Mechanika(m).przelicz();
  const idS = osS.id, idP = posr.id;
  naped(() => {
    const e = m.silnikNaOs(m.el(idS), { rozmiar: 'sredni', moc: 30 }); if (!e) throw new Error('silnik nie mieści się w skrzynce');
    if (m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p[1] < 0) throw new Error('silnik stanął na zewnątrz skrzynki');
  }, () => wsun(reka[0], m.el(idP), 3, reka[1]));
});

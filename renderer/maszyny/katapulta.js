// Maszyna z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Katapulta';
export const rodzaj = 'pracuje';
// rama na nóżkach, ramię z łyżką uniesione do rzutu, kamień w powietrzu
export const ikona = [['path', { d: 'M3 25h22M6 25l5-9 5 9' }], ['path', { d: 'M8 19L24 7' }], ['path', { d: 'M21 5.5l3.5 1.5-1 3' }], ['circle', { cx: 11, cy: 16, r: 1.3 }], ['circle', { cx: 25, cy: 3, r: 1.5 }]];

// Mechanizm korbowo-wahaczowy (wymiary w modułach): korba r na osi korby, łącznik l (odstęp jego skrajnych otworów),
// ramię obraca się na osi g otworów dalej i jest spięte z łącznikiem b modułów od tej osi. Wszystkie odmiany
// sprawdzone rachunkiem: korba obraca się w kółko, łącznik nigdy nie przechodzi nad osią ramienia (kąt przenoszenia
// 35°–145°), długi koniec ramienia chodzi tylko nad ramą (kąty w nawiasach, od poziomu).
const ODMIANY = [
  { g: 5, r: 1, l: 4, b: 3 },   // 34°–73°
  { g: 3, r: 1, l: 2, b: 3 },   // 19°–60°
  { g: 4, r: 1, l: 4, b: 2 },   // 47°–108°
  { g: 6, r: 2, l: 6, b: 3 },   // 36°–122°
  { g: 6, r: 1, l: 6, b: 2 },   // 51°–112°
  { g: 6, r: 1, l: 6, b: 3 },   // 56°–96°
  { g: 5, r: 1, l: 6, b: 3 },   // 73°–120°
];

export const buduj = ({ m, na, naOsi, sciana, celuj, przeciecie, xz, spnijStyk, naped, r }) => {
  const { g, r: kr, l, b } = r ? r.z(ODMIANY) : ODMIANY[0];
  const dlRam = r ? r.z([7, 9, 11].filter(x => x - 1 - b >= 4)) : 9;              // ramię: krótki koniec b, długi reszta
  const lyzka = { szer: r ? r.z([2, 3]) : 2, dl: r ? r.z([2, 3]) : 2 };
  const reka = r ? r.z(['korba', 'pokretlo', 'przekladnia']) : 'korba';
  const dlKorby = r ? r.int(2, 4) : 2, pokretlo = { srednica: r ? r.int(3, 5) : 4, uchwyt: r ? r.z(['raczka', 'karby']) : 'raczka' };

  // Dwie ramy 5 × 11 stoją równolegle (ściana A w płaszczyźnie 0, ściana B w 4 — liczymy w połówkach modułu wzdłuż
  // osi); w górnym rzędzie otworów: oś napędowa (2), oś korby (4) i oś ramienia (4 + g). Między ramami zębatka 8 na osi
  // napędowej kręci zębatką 24 na osi korby. Za ramą B: korba (6), łącznik (8), ramię (10), łyżka i tulejka (12).
  const A = na('rama', null, null, { rozmiar: 'r5x11' });
  const os = (i, dl, c) => { const o = na('os', A, 'bok:' + i + ':1', { dlugosc: dl }); m.ustawParametr(o, 'wysun', -c); return o; };
  const wsun = (typ, o, h, par) => {
    const w = m.naOsi(typ, par ? m.poprawione(m.czesc({ typ }), par) : undefined) || 1;
    const k = m.wolneNaOsi(o, w).find(x => Math.abs(m.wSwiecie(o, m.zaczep(o, 'poz:' + x)).p[1] - h * 10) < 1);
    if (k === undefined) throw new Error(`brak miejsca dla ${typ} w płaszczyźnie ${h}`);
    return naOsi(typ, o, k, par);
  };
  const pNap = 2, pKor = 4, pRam = 4 + g;
  // oś napędowa pierwsza: kto kręci maszyną bez silnika i korby (sprawdziany), bierze pierwszą ruchomą oś
  const osNap = os(pNap, 4, 1), osKor = os(pKor, 4, 3), osRam = os(pRam, 7, 6);
  { const k = m.wolneNaOsi(osRam, 1).find(x => Math.abs(m.wSwiecie(osRam, m.zaczep(osRam, 'poz:' + x)).p[1] - 40) < 1); if (k === undefined) throw new Error('brak miejsca na ramę B'); sciana('rama', osRam, k, 'bok:' + pRam + ':1', { rozmiar: 'r5x11' }); }
  wsun('zebatka', osKor, 2, { zeby: 24 });
  wsun('zebatka', osNap, 2, { zeby: 8 });
  new Mechanika(m).przelicz();

  // korba i czop: oś w otworze korby wystaje tylko na zewnątrz (oś korby kończy się na korbie — łącznik chodzi nad nią)
  const korba = wsun('belka-z-osia', osKor, 6, { dl: kr + 1 });
  const czop = na('os', korba, 'otw:' + kr, { dlugosc: 2 });
  { const y = w => { m.ustawParametr(czop, 'wysun', w); return m.wSwiecie(czop, m.zaczep(czop, 'poz:0')).p[1]; }; if (y(1) > y(-1)) y(1); }
  // ramię przypięte do swojej osi otworem b (krótki koniec b modułów, długi — reszta), luźno; łącznik na czopie
  const ramie = wsun('belka', osRam, 10, { dl: dlRam }); ramie.zaczep = 'otw:' + b; m.zmiana();
  const lacznik = wsun('belka', czop, 8, { dl: l + 1 });
  // węzeł: punkt b modułów od osi ramienia i l od czopa, pod osią ramienia (długi koniec ramienia idzie w górę)
  const wezel = przeciecie(xz(czop, 'poz:0'), l * 20, xz(osRam, 'poz:0'), b * 20);
  if (!wezel) throw new Error('łącznik nie sięga do ramienia');
  celuj(ramie, 'otw:0', wezel[0]); celuj(lacznik, 'otw:' + l, wezel[0]);
  spnijStyk(ramie, 'otw:0', lacznik, 'otw:' + l);
  if (xz(ramie, 'otw:' + (dlRam - 1))[1] < xz(osRam, 'poz:0')[1]) throw new Error('ramię katapulty nie stoi długim końcem w górę');
  wsun('tulejka', osRam, 12);   // trzyma ramię na osi

  // łyżka na długim końcu ramienia, na zewnątrz, na sztywno, otworem do góry
  {
    const mj = m.miejsca('lyzka', null, lyzka).filter(x => x.el === ramie && x.z.id === 'otw:' + (dlRam - 1) && x.strona).sort((p, q) => m.wSwiecie(ramie, q.z, q.strona).p[1] - m.wSwiecie(ramie, p.z, p.strona).p[1])[0];
    if (!mj) throw new Error('brak miejsca na łyżkę');
    const ly = m.dodaj('lyzka', mj, lyzka); m.ustawLuz(ly, false);
    const sr = () => { const p = m.pudlo(ly); return (p.min[2] + p.max[2]) / 2 - xz(ramie, 'otw:' + (dlRam - 1))[1]; };
    // ustawienie, w którym łyżka nie wchodzi w ramię (sprawdzane ściśle), i z tych — najniżej położona
    const czysta = () => !m.wchodziWRodzica(ly);
    let naj = Infinity, o0 = -1; for (let i = 0; i < 4; i++) { const v = sr(); if (v < naj && czysta()) { naj = v; o0 = ly.obrot || 0; } m.obroc(ly); }
    if (o0 < 0) throw new Error('łyżka w każdym ustawieniu wchodzi w ramię');
    while ((ly.obrot || 0) !== o0) m.obroc(ly);
  }

  // Napęd: silnik przypięty czołem do ramy A (dwa kołki obok osi napędowej), wyjściem na oś napędową. Ręcznie: korba albo
  // pokrętło na tej osi, albo korba na osobnej osi (róg ramy), która zębatką 8 kręci zębatką 24 na osi napędowej.
  const idNap = osNap.id, idA = A.id;
  // część na krzyżu osi tak, żeby to, co z niej wystaje (rączka), patrzyło na zewnątrz, od ramy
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
      wsun('zebatka', o, -2, { zeby: 24 });
      const o2 = na('os', m.el(idA), 'bok:0:1', { dlugosc: 3 }); m.ustawParametr(o2, 'wysun', 2);
      wsun('zebatka', o2, -2, { zeby: 8 });
      new Mechanika(m).przelicz();
      naZewnatrz('korba', o2, -4, { rodzaj: 'raczka', dl: 2 });
    }
  });
};

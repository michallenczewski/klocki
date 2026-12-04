// Trójkołowiec z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie,
// ikona i buduj (zob. spis.js).
//
// Pojemnik na baterie leży nisko w środku i jest łożyskiem dwóch osi: tylnej (przez jego tylny otwór; na jej końcach
// tylne koła — pojemnik siedzi między nimi) i pośredniej. Na tylnej osi na sztywno stoją dwie ściany z belek 13
// (y = ±3,5 modułu); drugim mocowaniem ścian są przekładki (belki 3 na kołkach w boku pojemnika, spięte ze ścianami).
// Wszystko poniżej w modułach wzdłuż x, licząc od środka pojemnika (jego otwory: −3, −1, 1, 3), od tyłu; X(x) = FX·x
// to położenie w świecie (FX = −1: trójkołowiec jedzie w stronę −x, tam, gdzie kręci go silnik):
//   −6  — silnik przypięty czołem do lewej ściany od środka, za pojemnikiem (ciało w poprzek podwozia)
//   −3  — tylna oś przez pojemnik: koła i duża zębatka za lewą ścianą
//   −1  — oś pośrednia przez pojemnik i obie ściany: zębatka łańcucha i mała zębatka za lewą ścianą
//  1…3  — przekładki
//    2  — belka L 3 × 5 za lewą ścianą (krótkie ramię na kołkach w otworach 2–4 ściany, długie pionowo w górę):
//         w jej górnym otworze ucho amortyzatora
//    5  — kołek wahacza (ostatni otwór lewej ściany)
//    8  — przednie koło na osi w końcu wahacza
// Napęd: silnik → zębatka → łańcuch → zębatka na osi pośredniej → mała zębatka → duża zębatka na tylnej osi → oba
// tylne koła (dwa stopnie przekładni, zwalniają 3–6 razy).
// Tylne koła siedzą na jednej osi (bez mechanizmu różnicowego), a przednie koło się nie skręca, więc trójkołowiec
// jedzie prosto.
// Zawieszenie przedniego koła (z prawdziwych części, 4.12.2026) — jednostronny wahacz jak w skuterze: belka 5 obraca się
// luźno na kołku w ostatnim otworze lewej ściany, od zewnątrz, i leży poziomo do przodu; w jej otworze 3 (x = 8) siedzi
// oś przedniego koła — wchodzi w środek, między ściany, które kończą się przed kołem (dlatego belki 13, nie 15).
// Amortyzator 6,5 idzie skośnie z górnego otworu belki L (x = 2, cztery moduły nad ścianą) w dół do przodu, okiem
// tłoczyska w otworze 2 wahacza (x = 7), w płaszczyźnie tuż za wahaczem — widać go z boku. Gdy przednie koło najedzie
// na garb, wahacz obraca się na kołku i wciska tłoczysko w amortyzator. Koła mają 44–48 mm (4 mm więcej niż przed
// zawieszeniem): przy 40–44 mm duża zębatka tylnej osi zaczepiała o progi toru, a amortyzowany przód nie pomagał już
// „podskokiem” jej przeskoczyć (w próbie jazdy trójkołowiec stawał przed progiem).

export const nazwa = 'Trójkołowiec';
export const rodzaj = 'jezdzi';
export const zasilanie = 'bateria';
// trójkołowiec z góry: dwa tylne koła, jedno przednie, rama, pojemnik między tylnymi kołami
export const ikona = [
  ['rect', { x: 3, y: 4, width: 4, height: 8, rx: 1.5 }], ['rect', { x: 3, y: 16, width: 4, height: 8, rx: 1.5 }],
  ['rect', { x: 21, y: 10, width: 4, height: 8, rx: 1.5 }], ['path', { d: 'M7 9h12l2 5-2 5H7' }], ['rect', { x: 9, y: 11, width: 7, height: 6, rx: 1 }],
];

import { Mechanika } from '../mechanika.js';

const M = 20;
const FX = -1;   // zob. wyżej: silnik w x = −6·FX, przednie koło w x = 8·FX

export const buduj = ({ m, naOsi, na, sciana, strona, spnij, silnikNa, celuj, wybor }) => {
  // ---- pomocnicy ----
  const P = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p;
  // otwór części e, którego środek leży w punkcie q świata (moduły)
  const otwor = (e, q) => { const z = m.zaczepy(e).find(z => z.typ === 'okragly' && Math.hypot(...P(e, z.id).map((v, i) => v - q[i] * M)) < 1); if (!z) throw new Error(`${e.typ}: brak otworu w ${q}`); return z.id; };
  // miejsce na osi (połówki modułu) najbliższe punktowi q świata (moduły)
  const kW = (os, q) => { const mo = m.uklad().get(os.id).m; return Math.round(((q[0] * M - mo[12]) * mo[4] + (q[1] * M - mo[13]) * mo[5] + (q[2] * M - mo[14]) * mo[6]) / 10); };
  // oś w otworze zid części r, sięgająca od punktu a do punktu b (moduły, wzdłuż otworu; długość w całych modułach)
  const os = (r, zid, a, b) => {
    const d = Math.hypot(...a.map((v, i) => v - b[i])), L = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 32].find(l => l >= d - 1e-6), o = m.dodaj('os', { el: r, z: m.zaczep(r, zid) }, { dlugosc: L });
    m.ustawParametr(o, 'wysun', -kW(o, a.map((v, i) => v + (b[i] - v) * (L / 2) / d))); return o;
  };
  const w = (typ, o, q, par) => naOsi(typ, o, kW(o, q), par);
  const kolki = e => m.elementy.filter(x => x.nalezy === e.id).map(x => x.zaczepRodzica);

  // ---- odmiany ----
  // koła: przednie stoi przed pojemnikiem (oś w 8, pojemnik kończy się w 4), więc najwyżej 48 mm; wszystkie trzy
  // jednakowe, żeby trójkołowiec stał poziomo
  const kolo = wybor([
    { srednica: 48, szer: 2, opona: 'terenowa', felga: 'szprychy' },
    { srednica: 44, szer: 2, opona: 'szosowa', felga: 'gwiazda' },
    { srednica: 48, szer: 2, opona: 'balonowa', felga: 'dziurki' },
    { srednica: 48, szer: 2, opona: 'gladka', felga: 'tarcza' },
  ], { srednica: 48, szer: 2, opona: 'terenowa', felga: 'szprychy' });
  // przekładnia: [silnik, pośrednia (łańcuch), pośrednia (zębatka), tylna oś] — 6 : 1, 3 : 1 albo 4,5 : 1
  const [zS, zP, zG, zT] = wybor([[8, 16, 8, 24], [8, 24, 16, 16], [16, 24, 8, 24]], [8, 16, 8, 24]);
  const Yw = 3.5, zw = 0.5;                             // ściany: y = ±3,5; otwory pojemnika i ścian na wysokości 0,5
  const X = x => FX * x;                                // położenie w świecie (zob. FX)

  // ---- podwozie ----
  const B = na('bateria-aaa', null, null);
  const T = os(B, otwor(B, [X(-3), 0, zw]), [X(-3), -8, zw], [X(-3), 8, zw]);     // tylna oś przez pojemnik
  const sciany = {};
  for (const st of [1, -1]) {
    // ściana nasadzona otworem 4 na tylną oś: otwory od X(−7) do X(5)
    const W = sciana('belka', T, kW(T, [X(-3), st * Yw, zw]), 'otw:4', { dl: 13 });
    if (Math.abs(P(W, 'otw:12')[0] - X(5) * M) > 1) { W.kat = 180; m.zmiana(); }
    if (Math.abs(P(W, 'otw:12')[0] - X(5) * M) > 1 || Math.abs(P(W, 'otw:0')[2] - zw * M) > 1) throw new Error('ściana trójkołowca nie leży wzdłuż pojemnika');
    sciany[st] = W;
    // przekładka: belka 3 na boku pojemnika (otwory X(1) i X(3)), spięta kołkiem ze ścianą
    const o3 = otwor(B, [X(3), 0, zw]), p = m.dodaj('belka', strona('belka', B, otwor(B, [X(1), 0, zw]), { dl: 3 }, st), { dl: 3 });
    for (let i = 0; i < 4 && !kolki(p).includes(o3); i++) m.obroc(p);
    if (!kolki(p).includes(o3)) throw new Error('przekładka nie trzyma się pojemnika');
    spnij(p, otwor(p, [X(1), st * 2.5, zw]), W, otwor(W, [X(1), st * Yw, zw]));
  }
  // oś pośrednia: przez drugi otwór pojemnika i obie ściany, za lewą ścianą zębatka łańcucha i mała zębatka
  const L = sciany[1], posr = os(B, otwor(B, [X(-1), 0, zw]), [X(-1), -Yw - 0.5, zw], [X(-1), Yw + 2.5, zw]);

  // ---- koła ----
  for (const st of [1, -1]) w('kolo', T, [X(-3), st * 7, zw], kolo);

  // ---- przednie koło na wahaczu ----
  const Yr = Yw + 1;                                    // płaszczyzna wahacza i belki L: tuż za lewą ścianą
  // część typ przypięta na sztywno kołkami do otworu zid rodzica r (od strony st) swoim otworem wlasny, obrócona
  // (i w razie potrzeby odbita) tak, żeby ok()
  const przypnij = (typ, r, zid, st, par, wlasny, ok) => {
    const e = m.dodaj(typ, strona(typ, r, zid, par, st), par);
    e.zaczep = wlasny; m.zmiana(); m.ustawLuz(e, false); m.kolki(e);
    for (let i = 0; i < 8 && !ok(e); i++) { if (i === 4) { e.lustro = !e.lustro; m.zmiana(); } m.obroc(e); m.ustawLuz(e, false); }
    if (!ok(e)) throw new Error(typ + ' nie staje przy ' + r.typ + ' ' + zid);
    return e;
  };
  const blisko = (e, zid, x, z) => Math.abs(P(e, zid)[0] - x * M) < 1 && Math.abs(P(e, zid)[2] - z * M) < 1;
  const xP = 5, xL = 2, xK = xP + 3;                    // kołek wahacza, belka L, przednie koło
  // wahacz: belka 5 luźno na kołku, poziomo do przodu
  const ram = m.dodaj('belka', strona('belka', L, otwor(L, [X(xP), Yw, zw]), { dl: 5 }, 1), { dl: 5 });
  ram.zaczep = 'otw:0'; m.zmiana(); m.ustawLuz(ram, true);
  if (celuj(ram, 'otw:3', [X(xK) * M, zw * M]) > 1) throw new Error('wahacz nie staje poziomo');
  // belka L: róg w otworze xL ściany, krótkie ramię do przodu po ścianie, długie pionowo w górę
  const slup = przypnij('belka-l', L, otwor(L, [X(xL), Yw, zw]), 1, { rozmiar: 'r3x5' }, 'dlugie:0', e => blisko(e, 'krotkie:2', X(xL + 2), zw) && blisko(e, 'dlugie:4', X(xL), zw + 4));
  if (kolki(slup).length < 2) throw new Error('belka L nie trzyma się ściany dwoma kołkami');
  amortyzuj(m, { ramie: ram, otworRamienia: 'otw:2', rama: slup, otworRamy: 'dlugie:4', strona: 1, rozmiar: 'r65', stronaTl: -1, stronaRamienia: 1 });
  // oś przedniego koła: od wahacza do środka podwozia, koło na środku
  const przod = os(ram, 'otw:3', [X(xK), Yr + 0.5, zw], [X(xK), -1, zw]);
  w('kolo', przod, [X(xK), 0, zw], kolo);

  // ---- napęd ----
  // oś silnika w lewej ścianie: wchodzi do środka podwozia w jego wyjście, a za ścianą ma zębatkę łańcucha
  const oS = os(L, otwor(L, [X(-6), Yw, zw]), [X(-6), 2, zw], [X(-6), 5, zw]);
  const zm = w('zebatka', oS, [X(-6), Yw + 1, zw], { zeby: zS }), zp = w('zebatka', posr, [X(-1), Yw + 1, zw], { zeby: zP });
  if (!m.dodajPas('lancuch', zm, zp)) throw new Error('łańcuch trójkołowca nie pasuje');
  w('zebatka', posr, [X(-1), Yw + 2, zw], { zeby: zG }); w('zebatka', T, [X(-3), Yw + 2, zw], { zeby: zT });
  silnikNa(L, otwor(L, [X(-6), Yw, zw]), otwor(L, [X(-7), Yw, zw]), -1, { rozmiar: 'sredni', moc: 30 });
};

// Amortyzator między ramą a ramieniem — kopia amortyzuj() z renderer/maszyny/amortyzator.js (bez przekładki) z jednym
// krokiem więcej: zanim tłoczysko zostanie spięte z ramieniem, amortyzator obraca się na swoim kołku tak, żeby oko
// tłoczyska wypadło jak najbliżej otworu ramienia. Bez tego mechanika domyka pętlę, zadzierając ramię (amortyzator
// po dodaniu stoi pionowo w górę, a tu ma leżeć skośnie w dół do przodu). Sprawdza to samo co amortyzuj().
function amortyzuj(m, { ramie, otworRamienia, rama, otworRamy, strona = 1, rozmiar = 'r65', stronaTl = -1, stronaRamienia = 1 }) {
  const stan = m.elementy.map(e => [e, e.kat, e.suw]), dodane = [];
  const cofnij = blad => {
    for (const e of dodane.reverse()) if (m.el(e.id)) m.usun(e.id);
    for (const [e, k, s] of stan) { e.kat = k; if (s === undefined) delete e.suw; else e.suw = s; }
    m.zmiana(); throw new Error('amortyzator: ' + blad);
  };
  const mjA = m.miejsca('amortyzator', null, { rozmiar }).find(x => x.el === rama && x.z.id === otworRamy && x.strona === strona);
  if (!mjA) cofnij(`brak miejsca na amortyzator w ${otworRamy}`);
  const am = m.dodaj('amortyzator', mjA, { rozmiar }); dodane.push(am); m.ustawLuz(am, true);
  const mjT = m.miejsca('tloczysko').find(x => x.el === am); if (!mjT) cofnij('brak miejsca na tłoczysko');
  const tl = m.dodaj('tloczysko', mjT); dodane.push(tl);
  // celowanie: kąt amortyzatora, przy którym oko tłoczyska leży najbliżej otworu ramienia
  const cel = m.wSwiecie(ramie, m.zaczep(ramie, otworRamienia)).p, oko = m.zaczepy(tl).find(z => z.grupa === 'oko').id;
  const odl = k => { am.kat = ((k % 360) + 360) % 360; m.zmiana(); const p = m.wSwiecie(tl, m.zaczep(tl, oko)).p; return Math.hypot(p[0] - cel[0], p[2] - cel[2]); };
  let k0 = 0, naj = Infinity; for (let k = 0; k < 360; k += 2) { const o = odl(k); if (o < naj) { naj = o; k0 = k; } }
  for (let d = 1; d > 1e-3; d /= 2) for (const k of [k0 - d, k0 + d]) { const o = odl(k); if (o < naj) { naj = o; k0 = k; } }
  odl(k0);
  const A = m.otworyDoSpiecia(tl).find(x => x.strona === stronaTl), B = m.otworyDoSpiecia(ramie).find(x => x.z.id === otworRamienia && x.strona === stronaRamienia);
  if (!A || !B || !m.spnij(A, B)) cofnij(`nie da się spiąć tłoczyska z ${otworRamienia} ramienia`);
  const mech = new Mechanika(m); mech.przelicz();
  const w = mech.wirnik(tl.id), g = w && w.z ? w.z.skok / 2 : 0;
  if (mech.konflikty.length) cofnij('pętla się nie domyka');
  if (!w || Math.abs(tl.suw || 0) > g - 1) cofnij(`tłoczysko poza skokiem (${Math.round(tl.suw || 0)})`);
  for (const e of [am, tl]) if (m.uwagi().has(e.id)) cofnij('amortyzator w coś wchodzi');
  const wr = mech.wirnik(ramie.id), s0 = tl.suw || 0, st = m.elementy.map(e => [e, e.kat, e.suw]);
  const ruch = [3, -6].map(d => { const ok = mech.krec(wr, d); return ok && Math.abs((tl.suw || 0) - s0) > 0.5; });
  for (const [e, k, s] of st) { e.kat = k; if (s === undefined) delete e.suw; else e.suw = s; } m.zmiana();
  if (!ruch[0] || !ruch[1]) cofnij('ramię nie ugina się w obie strony');
  return { amortyzator: am, tloczysko: tl };
}

// Trójkołowiec z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie,
// ikona i buduj (zob. spis.js).
//
// Pojemnik na baterie leży nisko w środku i jest łożyskiem dwóch osi: tylnej (przez jego tylny otwór; na jej końcach
// tylne koła — pojemnik siedzi między nimi) i pośredniej. Na tylnej osi na sztywno stoją dwie ściany z belek 15
// (y = ±3,5 modułu); drugim mocowaniem ścian są przekładki (belki 3 na kołkach w boku pojemnika, spięte ze ścianami).
// Wszystko poniżej w modułach wzdłuż x, licząc od środka pojemnika (jego otwory: −3, −1, 1, 3), od tyłu; X(x) = FX·x
// to położenie w świecie (FX = −1: trójkołowiec jedzie w stronę −x, tam, gdzie kręci go silnik):
//   −6  — silnik przypięty czołem do lewej ściany od środka, za pojemnikiem (ciało w poprzek podwozia)
//   −3  — tylna oś przez pojemnik: koła i duża zębatka za lewą ścianą
//   −1  — oś pośrednia przez pojemnik i obie ściany: zębatka łańcucha i mała zębatka za lewą ścianą
//  1…3  — przekładki
//    7  — przednia oś przez obie ściany, jedno koło na środku (sztywne)
// Napęd: silnik → zębatka → łańcuch → zębatka na osi pośredniej → mała zębatka → duża zębatka na tylnej osi → oba
// tylne koła (dwa stopnie przekładni, zwalniają 3–6 razy).
// Tylne koła siedzą na jednej osi (bez mechanizmu różnicowego), a przednie koło jest sztywne, więc trójkołowiec jedzie
// prosto.

export const nazwa = 'Trójkołowiec';
export const rodzaj = 'jezdzi';
export const zasilanie = 'bateria';
// trójkołowiec z góry: dwa tylne koła, jedno przednie, rama, pojemnik między tylnymi kołami
export const ikona = [
  ['rect', { x: 3, y: 4, width: 4, height: 8, rx: 1.5 }], ['rect', { x: 3, y: 16, width: 4, height: 8, rx: 1.5 }],
  ['rect', { x: 21, y: 10, width: 4, height: 8, rx: 1.5 }], ['path', { d: 'M7 9h12l2 5-2 5H7' }], ['rect', { x: 9, y: 11, width: 7, height: 6, rx: 1 }],
];

const M = 20;
const FX = -1;   // zob. wyżej: silnik w x = −6·FX, przednie koło w x = 7·FX

export const buduj = ({ m, naOsi, na, sciana, strona, spnij, silnikNa, wybor }) => {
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
  // koła: przednie stoi przed pojemnikiem (oś ±7, pojemnik kończy się w ±4), więc wszystkie mają 40–44 mm
  const kolo = wybor([
    { srednica: 44, szer: 2, opona: 'terenowa', felga: 'szprychy' },
    { srednica: 40, szer: 2, opona: 'szosowa', felga: 'gwiazda' },
    { srednica: 44, szer: 2, opona: 'balonowa', felga: 'dziurki' },
    { srednica: 44, szer: 2, opona: 'gladka', felga: 'tarcza' },
  ], { srednica: 44, szer: 2, opona: 'terenowa', felga: 'szprychy' });
  // przekładnia: [silnik, pośrednia (łańcuch), pośrednia (zębatka), tylna oś] — 6 : 1, 3 : 1 albo 4,5 : 1
  const [zS, zP, zG, zT] = wybor([[8, 16, 8, 24], [8, 24, 16, 16], [16, 24, 8, 24]], [8, 16, 8, 24]);
  const Yw = 3.5, zw = 0.5;                             // ściany: y = ±3,5; otwory pojemnika i ścian na wysokości 0,5
  const X = x => FX * x;                                // położenie w świecie (zob. FX)

  // ---- podwozie ----
  const B = na('bateria-aaa', null, null);
  const T = os(B, otwor(B, [X(-3), 0, zw]), [X(-3), -8, zw], [X(-3), 8, zw]);     // tylna oś przez pojemnik
  const sciany = {};
  for (const st of [1, -1]) {
    // ściana nasadzona otworem 4 na tylną oś: otwory od X(−7) do X(7)
    const W = sciana('belka', T, kW(T, [X(-3), st * Yw, zw]), 'otw:4', { dl: 15 });
    if (Math.abs(P(W, 'otw:14')[0] - X(7) * M) > 1) { W.kat = 180; m.zmiana(); }
    if (Math.abs(P(W, 'otw:14')[0] - X(7) * M) > 1 || Math.abs(P(W, 'otw:0')[2] - zw * M) > 1) throw new Error('ściana trójkołowca nie leży wzdłuż pojemnika');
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
  const przod = os(L, otwor(L, [X(7), Yw, zw]), [X(7), Yw + 0.5, zw], [X(7), -Yw - 0.5, zw]);
  w('kolo', przod, [X(7), 0, zw], kolo);

  // ---- napęd ----
  // oś silnika w lewej ścianie: wchodzi do środka podwozia w jego wyjście, a za ścianą ma zębatkę łańcucha
  const oS = os(L, otwor(L, [X(-6), Yw, zw]), [X(-6), 2, zw], [X(-6), 5, zw]);
  const zm = w('zebatka', oS, [X(-6), Yw + 1, zw], { zeby: zS }), zp = w('zebatka', posr, [X(-1), Yw + 1, zw], { zeby: zP });
  if (!m.dodajPas('lancuch', zm, zp)) throw new Error('łańcuch trójkołowca nie pasuje');
  w('zebatka', posr, [X(-1), Yw + 2, zw], { zeby: zG }); w('zebatka', T, [X(-3), Yw + 2, zw], { zeby: zT });
  silnikNa(L, otwor(L, [X(-6), Yw, zw]), otwor(L, [X(-7), Yw, zw]), -1, { rozmiar: 'sredni', moc: 30 });
};

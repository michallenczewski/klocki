// Maszyna z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Pełzak';
export const rodzaj = 'jezdzi';
// rama z silnikiem na górze, dwie duże zębatki z wygiętymi łapami
export const ikona = [['rect', { x: 4, y: 7, width: 20, height: 7, rx: 2 }], ['rect', { x: 11, y: 2, width: 6, height: 5, rx: 1 }],
  ['circle', { cx: 8, cy: 17, r: 4.5 }], ['circle', { cx: 20, cy: 17, r: 4.5 }], ['path', { d: 'M5 20l-3 3 3 3M23 20l3 3-3 3' }]];

export const buduj = (({ m, na, naOsi, sciana, wybor, kNaOsi, naped, silnikNa, spnijStyk }) => {
  // Rama 7 × 11 stoi pionowo. W dolnym rzędzie trzy osie: przednia i tylna z zębatkami 40 (na nich wygięte łapy), w środku
  // zębatka pośrednia — przednie i tylne łapy kręcą się w tę samą stronę. Na osi pośredniej stoi pionowa belka (przez
  // jej otwór przechodzi też oś napędowa albo kołek w górnym rzędzie ramy) i trzyma środkową oś. Silnik przypięty czołem
  // do tej belki u góry, nad łapami, kręci osią napędową, a ona przez zębatki na środkowej i pośredniej osi zębatkami 40
  // z łapami. Po drugiej stronie ramy widać cały rząd zębatek od silnika do łap.
  //  blisko: łapy 4 × 4 na osiach 4 moduły od środka; zębatki 24 → 24 → 24 → 40 (łapy wolniej niż silnik o 5 : 3)
  //  daleko: łapy 4 × 4 na osiach w rogach ramy (5 modułów od środka); 8 → 24 → 40 → 40 (pięć razy wolniej, silniej)
  //  wysoko: duże łapy (6 × 4 albo 7 × 3) w rogach ramy zataczają koło 5,9 modułu — silnik stoi wyżej, na belce 11
  //          przypiętej kołkiem do górnego rzędu ramy, a oś napędowa siedzi w tej belce; 8 → 40 → 40 → 40
  // Duże łapy na bliskich osiach zahaczałyby o siebie, a przy silniku w górnym rzędzie ramy — o silnik.
  const uklad = wybor(['blisko', 'daleko', 'daleko', 'wysoko', 'wysoko'], 'blisko'), daleko = uklad !== 'blisko', wysoko = uklad === 'wysoko';
  const lapy = wysoko ? wybor(['r6_4', 'r7_3'], 'r6_4') : 'r4_4';
  const naprzemian = wybor([true, true, false], true);   // łapy lewe i prawe na zmianę albo razem
  const R = na('rama', null, null, { rozmiar: 'r7x11' });
  const Y = (o, y) => kNaOsi(o, y * 20);   // miejsce na osi w module y świata (rama stoi w y = 0)
  // oś w otworze zid, przesunięta tak, żeby jej środek wypadł w module y świata
  const os = (rodzic, zid, dl, y) => {
    const o = na('os', rodzic, zid, { dlugosc: dl }); let naj = 0, d0 = Infinity;
    for (let w = -dl; w <= dl; w++) { m.ustawParametr(o, 'wysun', w); const d = Math.abs(m.uklad().get(o.id).m[13] - y * 20); if (d < d0) { d0 = d; naj = w; } }
    m.ustawParametr(o, 'wysun', naj); return o;
  };
  // przednia i tylna oś kończą się równo z łapami; pośrednia sięga do pionowej belki
  const [i1, i2] = daleko ? [0, 10] : [1, 9];
  const przod = os(R, 'bok:' + i1 + ':0', 5, 0), tyl = os(R, 'bok:' + i2 + ':0', 5, 0), posr = os(R, 'bok:5:0', 3, 0);
  naOsi('zebatka', posr, Y(posr, -1), { zeby: daleko ? 40 : 24 });
  const belka = sciana('belka', posr, Y(posr, 1), wysoko ? 'otw:0' : 'otw:1', { dl: wysoko ? 11 : 9 });
  const wGore = () => { const p = m.pudlo(belka); return p.max[2] - p.min[2] > 7 * 20 && p.max[2] > 4 * 20; };
  for (const kat of [0, 90, 180, 270]) { belka.kat = kat; m.zmiana(); if (wGore()) break; }
  if (!wGore()) throw new Error('belka nie stoi pionowo nad osią pośrednią');
  if (wysoko) spnijStyk(belka, 'otw:6', R, 'bok:5:1');   // kołek w górnym rzędzie ramy: belka nie obraca się na osi
  const srodkowa = os(belka, daleko ? 'otw:5' : 'otw:4', 3, 0);
  naOsi('zebatka', srodkowa, Y(srodkowa, -1), { zeby: wysoko ? 40 : 24 });
  // oś napędowa w górnym rzędzie ramy (wysoko: w belce, dwa moduły nad ramą): od wyjścia silnika (y = 2) na drugą
  // stronę, za łapy (y = −4,5), gdzie jest miejsce na korbę
  const napedowa = wysoko ? os(belka, 'otw:8', 7, -1) : os(R, 'bok:5:1', 7, -1);
  naOsi('zebatka', napedowa, Y(napedowa, -1), { zeby: daleko ? 8 : 24 });
  for (const o of [przod, tyl]) for (const strona of [1, -1]) {
    const z = naOsi('zebatka', o, Y(o, strona), { zeby: 40 });
    // wygięta belka przypięta dwoma kołkami do otworów zębatki, po zewnętrznej stronie
    const mj = m.miejsca('belka-katowa', null, { rozmiar: lapy }).filter(x => x.el === z && x.z.id === 'otw:0' && x.strona).sort((a, b) => (m.wSwiecie(z, b.z, b.strona).p[1] - m.wSwiecie(z, a.z, a.strona).p[1]) * strona)[0];
    if (!mj) throw new Error('brak otworu w zębatce 40');
    const lapa = m.dodaj('belka-katowa', mj, { rozmiar: lapy });
    m.zmienOtwor(lapa, 1);
    for (let i = 0; i < 4 && m.elementy.filter(e => e.nalezy === lapa.id).length < 2; i++) m.obroc(lapa);
    if (m.elementy.filter(e => e.nalezy === lapa.id).length < 2) throw new Error('łapa pełzaka trzyma się na jednym kołku');
    if (naprzemian && strona < 0) { m.obroc(z); m.obroc(z); }
  }

  // duże łapy z przodu i z tyłu w tym samym położeniu kołyszą ramą, aż ta się przewróci; tylne przestawione o ćwierć
  // obrotu (dziesięć zębów zębatki 40) — zawsze któraś para łap podpiera. Stronę dobrała próba jazdy.
  if (wysoko) { new Mechanika(m).przelicz(); tyl.kat = ((tyl.kat || 0) + (lapy === 'r7_3' && naprzemian ? 270 : 90)) % 360; m.zmiana(); }

  // Napęd ręczny: korba z rączką albo pokrętło na drugim końcu osi napędowej, za łapami; albo korba przez przekładnię —
  // na osobnej osi (w górnym rzędzie ramy, a przy dużych łapach na szczycie belki), z zębatką 8, która kręci zębatką 24
  // na osi napędowej (trzy obroty korby na jeden obrót osi: wolno, ale lekko). Gdy na osi napędowej jest już 8, zębatka 24
  // dla korby siedzi obok niej. Korba stoi za końcem osi napędowej, żeby ramię jej nie zahaczało.
  const reka = wybor(['korba', 'korba', 'pokretlo', 'przekladnia', 'przekladnia'], 'korba');
  const par = { dl: wybor([2, 3, 4], 2), srednica: wybor([3, 4, 5], 4), uchwyt: wybor(['raczka', 'karby'], 'raczka'), bok: wybor([7, 3], 7) };
  const idB = belka.id, idN = napedowa.id, idR = R.id;
  naped(() => silnikNa(m.el(idB), wysoko ? 'otw:8' : 'otw:7', wysoko ? 'otw:7' : 'otw:6', 1, { rozmiar: 'sredni', moc: 30 }), () => {
    const o = m.el(idN);
    if (reka === 'przekladnia') {
      const k = wysoko ? os(m.el(idB), 'otw:10', 7, -3) : os(m.el(idR), 'bok:' + par.bok + ':1', 7, -3), y = daleko ? -2 : -1;
      if (daleko) naOsi('zebatka', o, Y(o, y), { zeby: 24 });
      naOsi('zebatka', k, Y(k, y), { zeby: 8 });
      naOsi('korba', k, Y(k, -5.5), { rodzaj: 'raczka', dl: par.dl });   // ramię korby mija koniec osi napędowej
    } else if (reka === 'pokretlo') naOsi('pokretlo', o, Y(o, -3.5), { srednica: par.srednica, uchwyt: par.uchwyt });
    else naOsi('korba', o, Y(o, -3.5), { rodzaj: 'raczka', dl: par.dl });
  });
});

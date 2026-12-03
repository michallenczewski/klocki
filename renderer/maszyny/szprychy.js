// Maszyna z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Pojazd na szprychach';
export const rodzaj = 'jezdzi';
// dwa koła z krzyży szprych na jednej ramie, między nimi silnik
export const ikona = [['path', { d: 'M7 15h14' }], ['path', { d: 'M7 8v14M0 15h14' }], ['circle', { cx: 7, cy: 15, r: 2 }],
  ['path', { d: 'M21 8v14M14 15h14' }], ['circle', { cx: 21, cy: 15, r: 2 }], ['rect', { x: 11, y: 3, width: 6, height: 6, rx: 1 }]];

export const buduj = (({ m, na, naOsi, sciana, strona, wybor, naped, silnikNa }) => {
  // Dwie ściany z belek 15, między nimi rząd zębatek. Koła ze szprych siedzą na skrajnych osiach, oś napędowa jest
  // w środku: silnik przypięty czołem do ściany B kręci nią, a przez rząd zębatek oba koła (przód i tył w tę samą stronę).
  // Miejsca na osiach liczymy w połówkach modułu od środka ściany A (ściana B stoi na 4), c to środek osi.
  // Szprycha z belki 9 sięga 4,5 modułu od osi koła, z belki 7 — 3,5; silnik ma 1,5 modułu od osi napędowej w każdą
  // stronę, więc oś napędowa stoi 7 (albo 6) modułów od kół — szprychy mijają silnik o moduł.
  const szprycha = wybor([7, 9, 9], 9);
  // belka 9: rząd 24–24–40–24–24 w otworach 0, 3, 7, 11, 14; belka 7: pięć zębatek 24 w otworach 1, 4, 7, 10, 13
  const [otw, zeby] = szprycha === 9 ? [[0, 3, 7, 11, 14], [24, 24, 40, 24, 24]] : [[1, 4, 7, 10, 13], [24, 24, 24, 24, 24]];
  const A = na('belka', null, null, { dl: 15 }), srodek = new Map();
  const os = (rodzic, i, dl, c) => { const o = na('os', rodzic, 'otw:' + i, { dlugosc: dl }); m.ustawParametr(o, 'wysun', -c); srodek.set(o.id, c); return o; };
  const wsun = (typ, o, h, par, opc) => naOsi(typ, o, h - srodek.get(o.id), par, opc);
  // oś napędowa sięga od wyjścia silnika (7) przez obie ściany na drugą stronę, za szprychy (−11), gdzie jest miejsce na korbę
  const osie = otw.map((i, n) => n === 2 ? os(A, i, 9, -2) : n === 0 || n === 4 ? os(A, i, 11, 2) : os(A, i, 5, 2));
  const B = sciana('belka', osie[0], 4 - 2, 'otw:' + otw[0], { dl: 15 });
  osie.forEach((o, n) => { wsun('zebatka', o, 2, { zeby: zeby[n] }); if (n !== 2) { wsun('tulejka', o, -2); wsun('tulejka', o, 6); } });
  // koło ze szprych: zębatka 40 jest piastą, po obu jej stronach belka na dwóch kołkach, jedna w poprzek drugiej
  for (const o of [osie[0], osie[4]]) for (const znak of [-1, 1]) {
    const z = wsun('zebatka', o, znak === 1 ? 10 : -6, { zeby: 40 });
    for (const [ow, st] of [['otw:0', -1], ['otw:1', 1]]) {
      const b = m.dodaj('belka', strona('belka', z, ow, { dl: szprycha }, st), { dl: szprycha });
      for (let i = 0; i < (szprycha - 1) / 2 - 1; i++) m.zmienOtwor(b, 1);   // przypięta tak, że środek belki wypada na osi
      const dobrze = () => { const p = m.pudlo(b), q = m.pudlo(z); return m.elementy.filter(e => e.nalezy === b.id).length === 2 && [0, 2].every(i => Math.abs(p.min[i] + p.max[i] - q.min[i] - q.max[i]) < 1); };
      for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(b);
      if (!dobrze()) throw new Error('szprycha nie siedzi środkiem na osi na dwóch kołkach');
    }
  }
  // tylne koła o pół kroku szprych (45° to trzy zęby zębatki 24): zawsze któraś szprycha stoi na ziemi
  new Mechanika(m).przelicz(); osie[4].kat = ((osie[4].kat || 0) + 45) % 360; m.zmiana();

  // Napęd ręczny: korba z rączką albo pokrętło na końcu osi napędowej, za szprychami; albo korba przez przekładnię —
  // na osobnej osi w ścianie A, z zębatką 8, która kręci zębatką 24 na osi napędowej (trzy obroty korby
  // to jeden obrót osi napędowej: wolno, ale lekko). Przekładnia tylko przy belkach 9: przy 7 obok stałaby tulejka sąsiedniej osi.
  const reka = szprycha === 9 ? wybor(['korba', 'korba', 'pokretlo', 'przekladnia', 'przekladnia'], 'korba') : wybor(['korba', 'korba', 'pokretlo'], 'korba');
  const par = { korba: wybor([2, 3, 4], 2), srednica: wybor([3, 4, 5], 4), uchwyt: wybor(['raczka', 'karby'], 'raczka') };
  const idN = osie[2].id, idB = B.id, idA = A.id, osN = () => m.el(idN);
  naped(() => {
    silnikNa(m.el(idB), 'otw:' + otw[2], 'otw:' + (otw[2] + 1), 1, { rozmiar: 'sredni', moc: 30 });
    wsun('tulejka', osN(), -2);
  }, () => {
    if (reka === 'przekladnia') {
      wsun('zebatka', osN(), -2, { zeby: 24 });
      const o = os(m.el(idA), otw[2] + 2, 7, -6);   // od wewnętrznej strony ściany A do korby za końcem osi napędowej
      wsun('zebatka', o, -2, { zeby: 8 });
      wsun('korba', o, -12, { rodzaj: 'raczka', dl: par.korba });   // ramię korby mija koniec osi napędowej
    } else {
      wsun('tulejka', osN(), -2);
      if (reka === 'pokretlo') wsun('pokretlo', osN(), -10, { srednica: par.srednica, uchwyt: par.uchwyt });
      else wsun('korba', osN(), -10, { rodzaj: 'raczka', dl: par.korba });
    }
  });
});

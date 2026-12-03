// Robot dwunożny — maszyna z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy, spis.js).
//
// Tułów: dwie ramy 7 × 11 stojące pionowo, spięte wałem w górnym środku i belkami w poprzek z przodu i z tyłu. Nisko
// między ramami stoi pojemnik na baterie (dwa kołki w dolnym rzędzie ramy), nad nim, w górnym rzędzie, silnik
// przypięty czołem do ramy A.
// Napęd (jednym zdaniem): silnik → zębatka 8 → zębatka 24 tylnej korby → zębatka 8 na wale, który przechodzi przez
// tułów, a z obu jego końców zębatki 8 kręcą zębatkami 24 obu korb po każdej stronie.
// Noga: dwie korby po bokach tułowia (2 moduły przed i za wałem, kręcą się razem) niosą biodro — belkę 5 przypiętą do
// obu czopów. Biodro się nie obraca, tylko zatacza koło; z jego środka łącznik T (dwa kołki) prowadzi w dół udo, a na
// dole drugi łącznik T trzyma długą stopę. Stopa przez cały krok jest pozioma, więc robot stoi pewnie. Druga noga chodzi
// pół obrotu później (przeciwfaza).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Robot dwunożny';
export const rodzaj = 'chodzi';
export const zasilanie = 'bateria';
// tułów, dwie proste nogi i płaskie stopy
export const ikona = [['rect', { x: 7, y: 3, width: 14, height: 10, rx: 1.5 }], ['circle', { cx: 14, cy: 6.5, r: 1.5 }],
  ['path', { d: 'M10 13v10h6M18 13v8h6' }]];

export const buduj = ({ m, na, naOsi, sciana, strona, celuj, xz, spnijStyk, kNaOsi, wybor }) => {
  const szer = 8;                                      // odstęp ram (moduły): silnik ma 6, belki w poprzek 9
  // promień korby: 2 — wysoki krok; 1 — drobny, za to silnik kręci szybciej (moc 50), żeby robot nie dreptał w miejscu
  const [r, moc] = wybor([[2, 30], [2, 30], [1, 50]], [2, 30]);
  const udo = wybor([9, 9, 7, 11], 9);                 // długość uda (belka)
  const bat = wybor(['B', 'A'], 'B');                  // do której ramy przypięty jest pojemnik
  const stopa = wybor([11, 11, 13], 11);              // długość stopy (belka): krótsza niż 11 — robot kiwa się i przewraca

  // oś w otworze zid części rd, długości dl, ze środkiem w module y świata (wzdłuż osi Y)
  const osW = (rd, zid, dl, y) => {
    const o = na('os', rd, zid, { dlugosc: dl });
    for (let w = -12; w <= 12; w++) { m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - y * 20) < 1) return o; }
    throw new Error(`oś w ${zid} nie staje środkiem w ${y}`);
  };
  const wsun = (typ, o, y, par) => naOsi(typ, o, kNaOsi(o, y * 20), par);
  const pinow = e => m.elementy.filter(x => x.nalezy === e.id).length;

  const ramaA = na('rama', null, null, { rozmiar: 'r7x11' });
  const xS = xz(ramaA, 'bok:5:1')[0];
  // wał przez tułów: od zębatki przed ramą A (−1) do zębatki za ramą B (szer + 1)
  const wal = osW(ramaA, 'bok:5:1', szer + 3, szer / 2);
  const ramaB = sciana('rama', wal, kNaOsi(wal, szer * 20), 'bok:5:1', { rozmiar: 'r7x11' });
  const rowno = () => ['bok:0:0', 'bok:10:1', 'konce2:1:1'].every(zid => Math.hypot(...[0, 1].map(i => xz(ramaA, zid)[i] - xz(ramaB, zid)[i])) < 1);
  if (!rowno()) { ramaB.kat = 180; m.zmiana(); }
  if (!rowno()) throw new Error('rama B nie stoi równo z ramą A');
  // z przodu i z tyłu tułowia belka w poprzek: kołkiem w poprzecznym otworze ramy A i spięta z ramą B
  for (const zid of ['poprzek:0', 'poprzek:1']) {
    const zx = Math.sign(xz(ramaA, zid)[0] - xS), mj = m.miejsca('belka', null, { dl: szer + 1 }).filter(x => x.el === ramaA && x.z.id === zid && x.strona).sort((a, b) => (m.wSwiecie(ramaA, b.z, b.strona).p[0] - m.wSwiecie(ramaA, a.z, a.strona).p[0]) * zx)[0];
    if (!mj) throw new Error('brak miejsca na belkę w poprzek');
    const b = m.dodaj('belka', mj, { dl: szer + 1 }), cel = m.wSwiecie(ramaB, m.zaczep(ramaB, zid)).p;
    const blisko = () => { const p = m.wSwiecie(b, m.zaczep(b, 'otw:' + szer)).p; return Math.hypot(p[0] - cel[0], p[1] - cel[1], p[2] - cel[2]) < 30; };
    m.ustawLuz(b, true);
    for (let i = 0; i < 4 && !blisko(); i++) m.obroc(b);
    let ok = false; for (let k = 0; k < 360 && !ok; k += 90) { b.kat = k; m.zmiana(); ok = blisko() && Math.abs(m.wSwiecie(b, m.zaczep(b, 'otw:' + szer)).p[2] - cel[2]) < 1; }   // otwory stykają się czołami
    if (!ok) throw new Error('belka w poprzek nie sięga ramy B');
    spnijStyk(b, 'otw:' + szer, ramaB, zid);
  }

  // zębatki: na wale 8 z obu stron, na krótkich osiach korb (górny rząd, 2 moduły przed i za wałem) 24
  const strony = [{ rama: ramaA, zn: -1, y0: 0 }, { rama: ramaB, zn: 1, y0: szer }];
  for (const s of strony) {
    s.pl = n => s.y0 + s.zn * n;                       // n-ta płaszczyzna na zewnątrz ramy
    wsun('zebatka', wal, s.pl(1), { zeby: 8 });
    s.osie = [3, 7].map(i => osW(s.rama, 'bok:' + i + ':1', 3, (s.y0 + s.pl(2)) / 2));
    for (const o of s.osie) wsun('zebatka', o, s.pl(1), { zeby: 24 });
  }
  new Mechanika(m).przelicz();
  // Program ustawia zęby, obracając osie o pół zęba w jedną albo drugą stronę (±7,5°); dla zębatki 24 to ten sam
  // układ zębów, a korby muszą stać dokładnie równolegle — wszystkie cztery osie korb dostają ten sam kąt.
  { const k0 = strony[0].osie[0].kat || 0; for (const s of strony) for (const o of s.osie) o.kat = k0; m.zmiana(); new Mechanika(m).przelicz(); }
  // korby: na każdej osi belka z osią; obie korby jednej strony w tę samą stronę, druga strona pół obrotu dalej
  for (const s of strony) s.korby = s.osie.map(o => wsun('belka-z-osia', o, s.pl(2), { dl: r + 1 }));
  const kier = kr => { const a = xz(kr, 'otw:' + r), b = xz(kr, 'piasta'); return Math.round(Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI); };
  const roz = (a, b) => (((kier(b) - kier(a)) % 360) + 360) % 360;
  for (const s of strony) { for (let i = 0; i < 4 && roz(s.korby[0], s.korby[1]) !== 0; i++) m.obroc(s.korby[1]); if (roz(s.korby[0], s.korby[1]) !== 0) throw new Error('korby jednej nogi nie stają równolegle'); }
  for (let i = 0; i < 4 && roz(strony[0].korby[0], strony[1].korby[0]) !== 180; i++) { m.obroc(strony[1].korby[0]); m.obroc(strony[1].korby[1]); }
  if (roz(strony[0].korby[0], strony[1].korby[0]) !== 180) throw new Error('nogi nie stają w przeciwfazie');

  // nogi (płaszczyzny od ramy: 1 zębatki, 2 korby, 3 biodro i stopa, 4 łączniki T, 5 udo)
  // część przypięta kołkiem do otworu zid części e, po stronie płaszczyzny n
  const przypnij = (s, typ, e, zid, n, par) => {
    const z = m.zaczep(e, zid), y = m.wSwiecie(e, z).p[1], st = [1, -1].find(x => Math.abs(m.wSwiecie(e, z, x).p[1] + (m.wSwiecie(e, z, x).p[1] - y) - s.pl(n) * 20) < 2);
    if (st === undefined) throw new Error(`${typ} nie wypada w płaszczyźnie ${n}`);
    return m.dodaj(typ, { el: e, z, strona: st }, par);
  };
  // obraca część na kołkach, aż dobrze() (do 4 ćwierci obrotu)
  const obracaj = (e, dobrze, co) => { for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(e); if (!dobrze()) throw new Error(co); };
  for (const s of strony) {
    const [k1, k2] = s.korby;
    // biodro: belka 5 na czopach obu korb — nie obraca się, tylko zatacza koło
    const bio = przypnij(s, 'belka', k1, 'otw:' + r, 3, { dl: 5 }); m.ustawLuz(bio, true);
    if (celuj(bio, 'otw:4', xz(k2, 'otw:' + r)) > 0.5) throw new Error('biodro nie sięga drugiej korby');
    spnijStyk(bio, 'otw:4', k2, 'otw:' + r);
    // łącznik T środkiem na środku biodra, nóżką w dół (dwa kołki)
    const t1 = przypnij(s, 'belka-t', bio, 'otw:2', 4);
    obracaj(t1, () => pinow(t1) >= 2 && xz(t1, 'noga:2')[1] < xz(t1, 'otw:1')[1] - 30, 'łącznik biodra nie wisi nóżką w dół');
    // udo: belka na nóżce T (dwa kołki), w dół
    const u = przypnij(s, 'belka', t1, 'noga:1', 5, { dl: udo });
    obracaj(u, () => pinow(u) >= 2 && xz(u, 'otw:' + (udo - 1))[1] < xz(u, 'otw:0')[1] - 100, 'udo nie schodzi w dół na dwóch kołkach');
    // kostka: łącznik T środkiem na dole uda, nóżką w górę wzdłuż uda
    const t2 = przypnij(s, 'belka-t', u, 'otw:' + (udo - 1), 4);
    obracaj(t2, () => pinow(t2) >= 2 && xz(t2, 'noga:2')[1] > xz(t2, 'otw:1')[1] + 30, 'kostka nie stoi nóżką w górę');
    // stopa: długa belka na obu końcach poprzeczki kostki, pozioma, środkiem pod udem
    const sto = przypnij(s, 'belka', t2, 'otw:0', 3, { dl: stopa });
    sto.zaczep = 'otw:' + ((stopa - 1) / 2 - 1); m.zmiana(); m.kolki(sto);
    obracaj(sto, () => pinow(sto) >= 2 && Math.abs(xz(sto, 'otw:0')[1] - xz(sto, 'otw:' + (stopa - 1))[1]) < 1, 'stopa nie leży płasko');
  }

  // pojemnik na baterie: nisko między ramami, dwoma kołkami w dolnym rzędzie ramy, środkiem pod wałem
  { const rama = bat === 'B' ? ramaB : ramaA, zn = bat === 'B' ? -1 : 1, srodek = xz(ramaA, 'bok:5:0');
    const p = m.dodaj('bateria-aaa', strona('bateria-aaa', rama, 'bok:4:0', {}, zn));
    const dobrze = () => { const b = m.pudlo(p); return pinow(p) >= 2 && Math.abs((b.min[0] + b.max[0]) / 2 - srodek[0]) < 1 && b.max[2] - b.min[2] > 80 && Math.abs(b.min[2] - (srodek[1] - 10)) < 2; };
    for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(p);
    if (!dobrze()) { m.zmienOtwor(p, 1); for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(p); }
    if (!dobrze()) throw new Error('pojemnik nie staje prosto na dnie tułowia'); }

  // silnik: w górnym rzędzie ramy A (otwór 1), zębatka 8 przed ramą kręci zębatką 24 korby w otworze 3
  const osS = osW(ramaA, 'bok:1:1', 3, 0);
  wsun('zebatka', osS, -1, { zeby: 8 });
  new Mechanika(m).przelicz();
  const e = m.silnikNaOs(osS, { rozmiar: 'sredni', moc }); if (!e) throw new Error('silnik nie mieści się w tułowiu');
  if (m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p[1] < 0) throw new Error('silnik stanął na zewnątrz tułowia');
  new Mechanika(m).przelicz();
};

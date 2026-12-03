// Robak z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, zasilanie, ikona
// i buduj (zob. spis.js).
//
// Gąsienica z trzech segmentów w rzędzie: ogon, tułów i głowa — każdy to para ram 5 × 11.
// Tułów: dwie ramy pięć modułów od siebie (Y: rama A w 0, rama B w 10 połówkach modułu), a między nimi, nisko,
// pojemnik na baterie (na kołkach w dolnym rzędzie ramy A). Z górnego rzędu każdej ramy wystają do przodu i do tyłu
// belki-wysięgniki 15 — na ich końcach wiszą segmenty.
// Segment (głowa i ogon): z każdej strony rama 5 × 11 leżąca na boku. Jej wewnętrzny dolny róg siedzi na korbie
// w dolnym rogu tułowia, zewnętrzny — na osi z parą kółek z zapadką; tę oś trzyma od góry ramię (belka 7) zawieszone na
// końcu wysięgnika. Ramię wisi prawie pionowo, więc kółka przy obrocie korby jeżdżą tam i z powrotem prawie poziomo
// (w górę i w dół o 1–3 mm), a segment przy tym lekko kiwa nosem.
// Napęd (jednym zdaniem): silnik przypięty czołem do ramy B kręci osią, która przez otwór pojemnika przechodzi na
// drugą stronę ramy A; tam rząd zębatek w dolnym rzędzie (24 → 24 → 24 do tyłu, 24 → 8 → 24 do przodu) kręci wałami
// obu korb, a wały przechodzą przez cały tułów, więc korby po obu stronach chodzą razem.
// Pełzanie: korby głowy i ogona stoją naprzeciw siebie (zębatek jest pięć, więc kręcą się w tę samą stronę), więc
// robak na zmianę się rozciąga i kurczy. Wszystkie kółka toczą się tylko w stronę głowy: przy rozciąganiu zapiera się
// ogon, a głowa sunie naprzód; przy kurczeniu zapiera się głowa, a ogon podjeżdża. Tułów wisi między segmentami.
// Oś kółek kręci się w otworze ramy segmentu. W prawdziwym kółku z zapadką piasta powinna stać (oś w krzyżowym
// otworze), ale mechanika traktuje kółka na ruchomej części jak koła jezdne i wiąże ich obrót ze sobą — wtedy segmenty
// głowy i ogona zakleszczają się (mechanika.js, „Koła jadą po tej samej ziemi”).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Robak';
export const rodzaj = 'chodzi';
export const zasilanie = 'bateria';
// robak z boku: garb tułowia, dwa segmenty na kółkach, czułki
export const ikona = [['path', { d: 'M3 21c2-8 5-11 11-11s9 3 11 11' }], ['circle', { cx: 5, cy: 22, r: 2.5 }], ['circle', { cx: 23, cy: 22, r: 2.5 }],
  ['path', { d: 'M24 13l2-6M22 12l-1-6' }]];

export const buduj = ({ m, na, naOsi, sciana, strona, spnijStyk, celuj, przeciecie, xz, kNaOsi, wybor }) => {
  // Odmiany: promień korby (1 albo 2 moduły — dłuższy krok, robak pełznie dwa razy szybciej), wielkość kółek, czułki.
  const [r, sr] = wybor([[1, 32], [1, 32], [1, 40], [2, 32]], [1, 32]);
  const dlR = 7;
  const czulki = wybor([3, 3, 4, 2], 3);   // długość czułków (moduły)
  const rama = { rozmiar: 'r5x11' };
  const Y = h => h * 10;   // Y świata w połówkach modułu (rama A w 0, rama B w 10)
  // oś w otworze zid części rd, której środek leży w h
  const os = (rd, zid, dl, h) => {
    const o = na('os', rd, zid, { dlugosc: dl });
    for (let w = -2 * dl; w <= 2 * dl; w++) { m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - Y(h)) < 0.5) return o; }
    throw new Error(`oś w ${zid} nie staje środkiem w ${h}`);
  };
  const w = (typ, o, h, par, opc) => naOsi(typ, o, kNaOsi(o, Y(h)), par, opc);
  // czułek: łącznik potrójny (dwa kołki) jak najbliżej przodu ramy segmentu, po zewnętrznej stronie (zn wzdłuż Y),
  // poprzecznym otworem do góry; na nim płasko belka 3, a w niej czułek
  const czulek = (seg, zn) => {
    let naj = null;
    for (const mj of m.miejsca('lacznik-trzy').filter(x => x.el === seg && x.strona)) {
      const l = m.dodaj('lacznik-trzy', mj);
      for (let o = 0; o < 4; o++) {
        if (o) m.obroc(l);
        const b = m.wSwiecie(l, m.zaczep(l, 'bok')), dobrze = m.elementy.filter(x => x.nalezy === l.id).length >= 2 && !m.uwagi().size && b.n[2] > 0.9 && (b.p[1] - Y(5)) * zn > Y(8);
        if (dobrze && (!naj || b.p[0] > naj.x)) naj = { mj, o, x: b.p[0] };
      }
      m.usun(l.id);
    }
    if (!naj) throw new Error('brak miejsca na czułek');
    const l = m.dodaj('lacznik-trzy', naj.mj); for (let o = 0; o < naj.o; o++) m.obroc(l);
    // belka 3 na kołku w otworze łącznika (sztywno), wystaje do przodu; czułek w jej dwóch otworach
    const g = m.wSwiecie(l, m.zaczep(l, 'bok')).p[2];
    for (const mj of m.miejsca('belka', null, { dl: 3 }).filter(x => x.el === l && x.z.grupa === 'bok' && x.strona)) {
      const pl = m.dodaj('belka', mj, { dl: 3 }); m.ustawLuz(pl, false);
      for (let o = 0; o < 4; o++) {
        if (o) m.obroc(pl);
        for (let kat = 0; kat < 360; kat += 90) {
          pl.kat = kat; m.zmiana();
          const p0 = m.wSwiecie(pl, m.zaczep(pl, 'otw:0')).p, p2 = m.wSwiecie(pl, m.zaczep(pl, 'otw:2')).p;
          if (p0[2] < g || p2[0] < p0[0] + 30 || m.uwagi().size) continue;
          for (const mc of m.miejsca('antena', null, { wys: czulki }).filter(x => x.el === pl && (x.z.id === 'otw:2' || x.z.id === 'otw:1'))) for (let oa = 0; oa < 4; oa++) {
            const c = m.dodaj('antena', mc, { wys: czulki, czubek: 'kulka' }); for (let i = 0; i < oa; i++) m.obroc(c);
            const ostrz = [...m.uklad().values()].some(u => u.ostrzezenia.length);
            if (!ostrz && !m.uwagi().size && m.pudlo(c).max[2] > g + 60) return;
            m.usun(c.id);
          }
        }
      }
      m.usun(pl.id);
    }
    throw new Error('czułek nie staje do góry');
  };
  const A = na('rama', null, null, rama);
  // wały korb w dolnych rogach: od korby przed ramą A (−4) do korby za ramą B (14)
  const walT = os(A, 'bok:0:0', 10, 5);
  const B = sciana('rama', walT, kNaOsi(walT, Y(10)), 'bok:0:0', rama);
  const rowno = () => ['bok:0:0', 'bok:10:1', 'bok:4:0'].every(z => Math.hypot(xz(A, z)[0] - xz(B, z)[0], xz(A, z)[1] - xz(B, z)[1]) < 1);
  for (let k = 0; k < 4 && !rowno(); k++) { B.kat = k * 90; m.zmiana(); }
  if (!rowno()) throw new Error('rama B nie stoi równo z ramą A');
  const walG = os(A, 'bok:10:0', 10, 5);
  // otwór ramy B, który leży naprzeciw otworu zid ramy A
  const naprzeciw = zid => { const p = xz(A, zid), z = m.zaczepy(B).find(z => z.grupa === 'bok' && Math.hypot(xz(B, z.id)[0] - p[0], xz(B, z.id)[1] - p[1]) < 1); if (!z) throw new Error('brak otworu B przy ' + zid); return z.id; };

  // rząd zębatek przed ramą A (płaszczyzna −2): 24 na wale ogona (otwór 0), 24 w 3, 24 na osi silnika (6), 8 w 8,
  // 24 na wale głowy (10). Oś silnika siedzi w ramie B i przechodzi przez pojemnik.
  const osS = os(B, naprzeciw('bok:6:0'), 7, 4);
  const p3 = os(A, 'bok:3:0', 2, -1), p8 = os(A, 'bok:8:0', 2, -1);
  w('zebatka', walT, -2, { zeby: 24 }); w('zebatka', p3, -2, { zeby: 24 }); w('zebatka', osS, -2, { zeby: 24 });
  w('zebatka', p8, -2, { zeby: 8 }); w('zebatka', walG, -2, { zeby: 24 });

  // pojemnik na baterie: nisko, między ramami, na kołkach w dolnym rzędzie ramy A
  const bat = m.dodaj('bateria-aaa', strona('bateria-aaa', A, 'bok:4:0', {}, 1), {});
  for (let i = 0; i < 4 && !(Math.abs((m.pudlo(bat).min[0] + m.pudlo(bat).max[0]) / 2) < 1 && m.pudlo(bat).min[2] < -45); i++) m.obroc(bat);
  if (m.pudlo(bat).min[2] > -45 || m.pudlo(bat).max[2] > 50 || m.pudlo(bat).max[1] > Y(10) || m.pudlo(bat).min[1] < 0) throw new Error('pojemnik nie leży między ramami');
  new Mechanika(m).przelicz();
  if (m.elementy.filter(x => x.nalezy === bat.id).length < 2) throw new Error('pojemnik nie trzyma się na dwóch kołkach');

  // korby na obu końcach obu wałów: przed ramą A (−4) i za ramą B (14)
  const konce = [[walT, -1], [walG, 1]].map(([wal, zn]) => ({ wal, zn, A: w('belka-z-osia', wal, -4, { dl: r + 1 }), B: w('belka-z-osia', wal, 14, { dl: r + 1 }) }));
  // Fazy: korby jednego wału równolegle, korby głowy naprzeciw korb ogona (pół obrotu) — robak na zmianę się rozciąga
  // i kurczy. Korbę obracamy o ćwierć obrotu na krzyżu, a wał ogona — o całe zęby zębatki 24 (15°).
  const kier = kr => { const a = xz(kr, 'otw:' + r), b = xz(kr, 'piasta'); return Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI; };
  const roz = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);
  for (const k of konce) { for (let i = 0; i < 4 && roz(kier(k.A), kier(k.B)) > 0.5; i++) m.obroc(k.B); }
  const [T, G] = konce, cel = () => kier(G.A) + 180;
  for (let i = 0; i < 4 && roz(kier(T.A), cel()) > 46; i++) { m.obroc(T.A); m.obroc(T.B); }
  for (let i = 0; i < 24 && roz(kier(T.A), cel()) > 7.6; i++) { walT.kat = ((walT.kat || 0) + 15) % 360; m.zmiana(); new Mechanika(m).przelicz(); }
  new Mechanika(m).przelicz();
  const fazy = () => roz(kier(T.A), kier(G.A) + 180) < 8 && konce.every(k => roz(kier(k.A), kier(k.B)) < 0.5);
  if (!fazy()) throw new Error('korby nie stają tak, jak trzeba: ' + konce.map(k => [kier(k.A), kier(k.B)].map(Math.round).join('/')).join(' '));

  // Strona robaka: płaszczyzny (połówki modułu) wysięgnika, korby i ramienia, segmentu, tulejki oraz kółek.
  const strony = [{ rama: A, wys: -2, kor: -4, seg: -6, tul: -8, kola: [-2, -8], kr: 'A' }, { rama: B, wys: 12, kor: 14, seg: 16, tul: 18, kola: [12, 18], kr: 'B' }];
  for (const s of strony) for (const k of konce) {
    // wysięgnik: belka 15 na kołkach w górnym rzędzie ramy (otwory 6–10 albo 0–4), wystaje 10 modułów poza ramę
    const zid = s.rama === A ? (k.zn > 0 ? 'bok:6:1' : 'bok:4:1') : naprzeciw(k.zn > 0 ? 'bok:6:1' : 'bok:4:1');
    const wys = m.dodaj('belka', strona('belka', s.rama, zid, { dl: 15 }, Math.sign(s.wys - 5)), { dl: 15 });
    const xK = xz(s.rama, zid)[0] + k.zn * 280;
    for (let i = 0; i < 4 && Math.abs(xz(wys, 'otw:14')[0] - xK) > 1; i++) m.obroc(wys);
    if (Math.abs(xz(wys, 'otw:14')[0] - xK) > 1 || Math.abs(xz(wys, 'otw:14')[1] - xz(s.rama, zid)[1]) > 1) throw new Error('wysięgnik nie leży wzdłuż górnego rzędu');
    const kr = k[s.kr], czop = na('os', kr, 'otw:' + r, { dlugosc: 3 });
    { const y = v => { m.ustawParametr(czop, 'wysun', v * 2); return (m.wSwiecie(czop, m.zaczep(czop, 'poz:0')).p[1] - Y(s.kor)) * Math.sign(s.seg - s.kor); }; if (y(1) < y(-1)) y(-1); }
    // segment: rama 5 × 11 na czopie korby (dolny róg), oś kółek w drugim dolnym rogu; rama stoi nad tą linią
    const piv = xz(wys, 'otw:14'), kolano = (przeciecie(xz(czop, 'poz:0'), 200, piv, (dlR - 1) * 20) || [])[0];
    if (!kolano) throw new Error('segment nie sięga ramienia');
    const seg = w('rama', czop, s.seg, { rozmiar: 'r5x11' });
    let dol = null;
    for (const j of [0, 1]) {
      seg.zaczep = `bok:0:${j}`; m.zmiana();
      if (celuj(seg, `bok:10:${j}`, kolano) > 0.5) throw new Error('segment nie sięga kolana');
      if (xz(seg, `bok:5:${1 - j}`)[1] > xz(seg, `bok:5:${j}`)[1] + 40) { dol = j; break; }
    }
    if (dol === null) throw new Error('segment nie staje nad kółkami');
    const osK = os(seg, `bok:10:${dol}`, 4, (s.kola[0] + s.kola[1]) / 2);
    // ramię: belka na osi kółek, wisi na końcu wysięgnika
    const ram = w('belka', osK, s.kor, { dl: dlR });
    if (celuj(ram, "otw:" + (dlR - 1), piv) > 0.5) throw new Error('ramię nie sięga wysięgnika');
    spnijStyk(ram, 'otw:' + (dlR - 1), wys, 'otw:14');
    w('tulejka', czop, s.tul);
    // kółka z zapadką: wszystkie toczą się tylko w stronę głowy (+X)
    const kier1 = Math.sign(m.uklad().get(osK.id).m[5]) || 1;
    for (const h of s.kola) w('kolko-zapadka', osK, h, { srednica: sr, kierunek: kier1 > 0 ? 'przod' : 'tyl' });
    // głowa: czułki na przodzie obu ram segmentu głowy
    if (k.zn > 0) czulek(seg, Math.sign(s.seg - 5));
  }
  new Mechanika(m).przelicz();
  if (!fazy()) throw new Error('spinanie segmentów przestawiło korby');

  // silnik przypięty czołem do ramy B, na zewnątrz tułowia, wyjściem na osi, która przechodzi przez pojemnik
  const e = m.silnikNaOs(m.el(osS.id), { rozmiar: 'sredni', moc: 30 });
  if (!e) throw new Error('silnik nie mieści się przy ramie B');
  if (m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p[1] < Y(10)) throw new Error('silnik stanął w tułowiu');
  new Mechanika(m).przelicz();
};

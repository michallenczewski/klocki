// Maszyny: gotowe modele budowane tymi samymi krokami co w oknie (dodaj, przypnij, zepnij). Korzysta z nich skrypt
// scripts/gotowe-modele.mjs (zapisuje pliki do katalog/modele) i „Losuj” (losuj.js), który dobiera wymiary generatorem r.
// Bez okna — działa też w node.
import { Model } from './model.js';
import { Mechanika } from './mechanika.js';
// maszyny w osobnych plikach (renderer/maszyny/<id>.js): każda oddaje [nazwa, buduj]
import { MASZYNY_PLIKI } from './maszyny/spis.js';
import { amortyzuj } from './maszyny/amortyzator.js';

// r: generator losowy (losuj.js) — gdy jest, maszyny dobierają nim swoje wymiary; bez niego budują się zawsze tak samo
export function budowa(kat, r, opcje) {
  const m = new Model(kat);
  // wybor(opcje, domyślna): losowa z opcji, gdy maszyna jest losowana; inaczej domyślna
  const wybor = (opcje, domyslna) => (r ? r.z(opcje) : domyslna);
  // na(typ, rodzic, zaczep, parametry, { obrot, lustro, strona }) — rodzic null: pierwsza część
  const na = (typ, r, zid, par, o = {}) => {
    if (!r) return m.dodaj(typ, null, par);
    const mj = m.miejsca(typ, null, par).find(x => x.el === r && x.z.id === zid && (o.strona ? x.strona === o.strona : !x.strona));
    if (!mj) throw new Error(`brak miejsca ${zid} dla ${typ}`);
    const e = m.dodaj(typ, mj, par);
    for (let i = 0; i < (o.obrot || 0); i++) m.obroc(e);
    if (o.lustro) { const d = m.lustro(e); if (!d) throw new Error(`lustro ${typ} przy ${zid} się nie udało`); }
    if (o.luz !== undefined) m.ustawLuz(e, o.luz);
    return e;
  };
  // część na osi w miejscu k (połówki modułu od środka osi); obrot: ile ćwierci obrotu na krzyżu
  const naOsi = (typ, os, k, par, o = {}) => {
    if (!m.wolneNaOsi(os, m.naOsi(typ, par ? m.poprawione(m.czesc({ typ }), par) : undefined) || 1).includes(k)) throw new Error(`brak miejsca poz:${k} dla ${typ}`);
    const e = m.dodaj(typ, { el: os, z: m.zaczep(os, 'poz:' + k) }, par);
    for (let i = 0; i < (o.obrot || 0); i++) m.obroc(e);
    return e;
  };
  // spina otwór za części a z otworem zb części b: ze stron, które patrzą na siebie i dają się domknąć
  const spnij = (a, za, b, zb) => {
    for (const A of m.otworyDoSpiecia(a).filter(x => x.z.id === za)) for (const B of m.otworyDoSpiecia(b).filter(x => x.z.id === zb)) {
      const s = m.spnij(A, B), mech = new Mechanika(m); mech.przelicz();
      if (!mech.konflikty.some(k => k.rodzaj === 'spiecie')) return s;
      m.rozepnij(s.id);
    }
    if ((typeof process !== 'undefined' && process.env && process.env.SZCZEGOLY)) console.log('  spięcie:', m.otworyDoSpiecia(a).filter(x => x.z.id === za).map(x => x.strona + ':' + x.p.map(Math.round)), '/', m.otworyDoSpiecia(b).filter(x => x.z.id === zb).map(x => x.strona + ':' + x.p.map(Math.round)), 'luz', m.luzny(a), m.luzny(b), 'rodzice', a.rodzic, a.zaczepRodzica, b.rodzic, b.zaczepRodzica);
    throw new Error(`spięcie ${a.typ} ${za} z ${b.typ} ${zb} się nie udało`);
  };
  // druga ściana: belka nasadzona na oś otworem zid, na sztywno, pod kątem kat
  const sciana = (typ, os, k, zid, par, kat = 0) => { const e = naOsi(typ, os, k, par); e.zaczep = zid; e.kat = kat; e.lustro = false; m.ustawLuz(e, false); return e; };
  // strona otworu zid części e, po której przypięta część typ stanie dalej (znak = 1) albo bliżej (−1) w kierunku osi Y świata
  const strona = (typ, e, zid, par, znak) => { const l = m.miejsca(typ, null, par).filter(x => x.el === e && x.z.id === zid && x.strona).sort((a, b) => (m.wSwiecie(e, b.z, b.strona).p[1] - m.wSwiecie(e, a.z, a.strona).p[1]) * znak); if (!l.length) throw new Error(`brak wolnej strony ${zid} dla ${typ}`); return l[0]; };
  // ustawia kąt luźnej części tak, żeby ocena() była największa (pętla domknie się obok tego ustawienia)
  const ustaw = (e, ocena, katy = [0, 45, 90, 135, 180, 225, 270, 315]) => { let naj = -Infinity, k0 = 0; for (const k of katy) { e.kat = k; m.zmiana(); const o = ocena(); if (o > naj) { naj = o; k0 = k; } } e.kat = k0; m.zmiana(); };
  // obraca luźną część tak, żeby jej otwór zid stanął jak najbliżej punktu cel = [x, z]; oddaje, ile zabrakło
  const celuj = (e, zid, cel) => {
    const odl = k => { e.kat = ((k % 360) + 360) % 360; m.zmiana(); const p = m.wSwiecie(e, m.zaczep(e, zid)).p; return Math.hypot(p[0] - cel[0], p[2] - cel[1]); };
    let k0 = 0, naj = Infinity; for (let k = 0; k < 360; k += 2) { const o = odl(k); if (o < naj) { naj = o; k0 = k; } }
    for (let d = 1; d > 1e-4; d /= 2) for (const k of [k0 - d, k0 + d]) { const o = odl(k); if (o < naj) { naj = o; k0 = k; } }
    odl(k0); return naj;
  };
  // punkty przecięcia dwóch okręgów (środek [x, z], promień): [niższy, wyższy] albo null
  const przeciecie = (p, rp, q, rq) => {
    const dx = q[0] - p[0], dz = q[1] - p[1], D = Math.hypot(dx, dz); if (!D || D > rp + rq || D < Math.abs(rp - rq)) return null;
    const t = (rp * rp - rq * rq + D * D) / (2 * D), h = Math.sqrt(Math.max(0, rp * rp - t * t)), s = [p[0] + dx / D * t, p[1] + dz / D * t];
    return [[s[0] - dz / D * h, s[1] + dx / D * h], [s[0] + dz / D * h, s[1] - dx / D * h]].sort((a, b) => a[1] - b[1]);
  };
  const xz = (e, zid) => { const p = m.wSwiecie(e, m.zaczep(e, zid)).p; return [p[0], p[2]]; };
  // spina dwa otwory, które już leżą na sobie (po celuj): bierze te ich końce, które się stykają. Nie próbuje innych
  // końców — nieudana próba spięcia potrafi przestawić zębatki o kilka zębów.
  const spnijStyk = (a, za, b, zb) => {
    let naj = null;
    for (const A of m.otworyDoSpiecia(a).filter(x => x.z.id === za)) for (const B of m.otworyDoSpiecia(b).filter(x => x.z.id === zb)) { const d = Math.hypot(...A.p.map((v, i) => v - B.p[i])); if (!naj || d < naj.d) naj = { A, B, d }; }
    if (!naj || naj.d > 1) throw new Error(`otwory ${a.typ} ${za} i ${b.typ} ${zb} nie leżą na sobie (${naj ? naj.d.toFixed(1) : 'zajęte'})`);
    const s = m.spnij(naj.A, naj.B), mech = new Mechanika(m); mech.przelicz();
    if (mech.konflikty.some(k => k.rodzaj === 'spiecie')) throw new Error(`spięcie ${a.typ} ${za} z ${b.typ} ${zb} się nie udało`);
    return s;
  };
  // miejsce na osi (połówki modułu od jej środka) najbliższe punktowi o współrzędnej Y świata
  const kNaOsi = (os, y) => { const mo = m.uklad().get(os.id).m; return Math.round((y - mo[13]) / (mo[5] * 10)); };
  // Silnik przypięty czołem do belki: jego wyjście trafia w otwór „srodek” belki, a dwa czołowe otwory w sąsiednie
  // („obok” — pierwszy z nich). znak: po której stronie belki (wzdłuż Y świata) stoi silnik.
  const silnikNa = (belka, srodek, obok, znak, par) => {
    const cel = m.wSwiecie(belka, m.zaczep(belka, srodek)).p, mj = strona('silnik', belka, obok, par, znak);
    const e = m.dodaj('silnik', mj, par), czola = m.zaczepy(e).filter(z => z.grupa === 'czolo').map(z => z.id);
    for (const zid of czola) for (let o = 0; o < 4; o++) {
      e.zaczep = zid; e.obrot = o; delete e.luz; m.zmiana(); m.kolki(e);
      const w = m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p, kolkow = m.elementy.filter(x => x.nalezy === e.id).length;
      if (kolkow === 2 && Math.hypot(w[0] - cel[0], w[2] - cel[2]) < 1) return e;
    }
    throw new Error('silnik nie pasuje czołem do belki przy ' + srodek);
  };
  // Napęd w dwóch odmianach. silnik() dokłada silnik i wszystko, co do niego należy; reka() — korbę albo pokrętło
  // (gdy silnik jest już zdjęty). Obie odmiany trafiają do modelu (m.naped), a zostaje ta, o którą proszono
  // (opcje.silnik, domyślnie silnik). Oś napędowa ma siedzieć w ramie, nie w silniku — zostaje przy obu odmianach.
  // Wołać na końcu budowy: po drodze model bywa wczytywany od nowa, więc wcześniejsze zmienne z częściami tracą ważność.
  // Baza „na korbę” (Michał, 3.12.2026: osobna baza bez baterii i osobna z baterią): maszyny z tego pliku mają tylko
  // napęd ręczny. Budujemy jak dawniej (silnik, potem zdjęcie go — silnik bywa potrzebny, bo wydłuża oś pod korbę),
  // ale do modelu trafia wyłącznie ręka: bez schowka i bez przełącznika „Silnik”.
  // opcje.dwaNapedy: dawny zapis obu odmian (silnik + schowek z korbą) — tylko dla sprawdzianów formatu pliku
  const naped = (silnik, reka) => { if (opcje && opcje.dwaNapedy) return napedDwa(silnik, reka); napedDwa(silnik, reka, false); m.naped = null; m.zmiana(); new Mechanika(m).przelicz(); };
  const napedDwa = (silnik, reka, zSilnikiem = !opcje || opcje.silnik !== false) => {
    const ids = () => new Set(m.elementy.map(e => e.id)); let przed = ids(); silnik();
    m.naped = { silnik: m.elementy.filter(e => !przed.has(e.id)).map(e => e.id), reka: [], schowek: [], spiecia: [] };
    if (!m.naped.silnik.some(id => m.czesc(m.el(id)).silnik)) throw new Error('odmiana z silnikiem nie ma silnika');
    m.przelaczNaped(); przed = ids(); reka(); m.naped.reka = m.elementy.filter(e => !przed.has(e.id)).map(e => e.id);
    if (!m.naped.reka.length) throw new Error('odmiana ręczna nie ma korby ani pokrętła');
    if (zSilnikiem) m.przelaczNaped();
    new Mechanika(m).przelicz();
  };
  // Najprostszy napęd: silnik przypięty czołem do ramy na osi os (siedzącej w otworze ramy); ręcznie — korba z rączką
  // na tym samym końcu osi.
  const napedNaOsi = (os, par = { rozmiar: 'sredni', moc: 30 }, korba = { rodzaj: 'raczka', dl: 2 }) => {
    const id = os.id; let zn = 1;
    naped(() => {
      const e = m.silnikNaOs(m.el(id), par); if (!e) throw new Error('silnik nie mieści się na osi napędowej');
      const mo = m.uklad().get(id).m, w = m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p; zn = Math.sign((w[0] - mo[12]) * mo[4] + (w[1] - mo[13]) * mo[5] + (w[2] - mo[14]) * mo[6]) || 1;
    }, () => {
      // korba na końcu osi po stronie silnika; gdy tam w coś wchodzi — na drugim końcu
      const lista = m.miejsca('korba', null, korba).filter(x => x.el.id === id).sort((a, b) => (b.z.k - a.z.k) * zn), konce = [lista[0], lista[lista.length - 1]].filter(Boolean);
      for (const mj of konce) { const k = m.dodaj('korba', m.miejsca('korba', null, korba).find(x => x.el.id === id && x.z.k === mj.z.k), korba); if (!m.uwagi().size) return; m.usun(k.id); }
      throw new Error('korba na osi napędowej w coś wchodzi');
    });
  };
  return { r, wybor, m, na, naOsi, spnij, sciana, strona, ustaw, silnikNa, kNaOsi, celuj, przeciecie, xz, spnijStyk, naped, napedNaOsi, opcje };
}

// do której grupy w galerii należy maszyna
export const RODZAJ = { lazik: 'jezdzi', 'latajacy-czolg': 'jezdzi', 'helikopter-potwor': 'jezdzi', 'rakieta-wyscigowa': 'jezdzi', 'lodz-pajak': 'jezdzi', koparka: 'jezdzi',   wozek: 'jezdzi', czworonog: 'chodzi', silnik: 'pracuje', przekladnia: 'pracuje', wieza: 'pracuje', machacz: 'pracuje' };
// ikony maszyn do galerii: proste kreski w polu 28 × 28, jak ikony części na półce
const k = (cx, cy, r) => ['circle', { cx, cy, r }], p = d => ['path', { d }], pr = (x, y, width, height, rx = 1) => ['rect', { x, y, width, height, rx }];
export const IKONY_ = {
  // samochód terenowy: nadwozie z kabiną, dwa duże koła, antena
  lazik: [p('M3 16h22v-3l-3-1h-4l-2-4H9l-1 4H5l-2 1z'), k(8.5, 19.5, 4), k(20, 19.5, 4), p('M21 12V4'), k(21, 3.5, 1)],
  // czołg ze skrzydłem: kadłub, wieżyczka z lufą, koła, skrzydło na górze
  'latajacy-czolg': [p('M3 18h22l-3-5H7z'), pr(10, 9, 6, 4), p('M16 11h8'), k(8, 21, 3), k(20, 21, 3), p('M3 5h22M13 5v4')],
  // helikopter na wielkich kołach: kabina, wirnik
  'helikopter-potwor': [p('M6 16a8 6 0 0 1 16 0z'), k(8, 20.5, 4.5), k(20, 20.5, 4.5), p('M14 10V5M3 5h22')],
  // rakieta na kołach: ostry dziób, statecznik
  'rakieta-wyscigowa': [p('M3 18h15l7-4-7-4H7l-4 4z'), p('M7 10L4 4h6l2 6'), k(9, 22, 2.5), k(17, 22, 2.5)],
  // łódź na pajęczych nogach
  'lodz-pajak': [p('M3 10h22l-4 6H7z'), p('M11 10V6h6v4'), p('M8 16l-4 8M12 16l-1 8M16 16l1 8M20 16l4 8')],
  // koparka: podwozie, kabina, ramię z łyżką
  koparka: [pr(3, 19, 14, 5, 2.5), pr(5, 11, 7, 8), p('M12 13l8-7 4 6'), p('M24 12l1 5-5-1z')],
  // wózek: rama z otworami na dwóch kołach
  wozek: [pr(4, 8, 20, 8, 2), k(9, 12, 1), k(14, 12, 1), k(19, 12, 1), k(8, 21, 3.5), k(20, 21, 3.5)],


  // czworonóg: grzbiet i cztery nogi z kolanami
  czworonog: [pr(3, 6, 22, 5, 2.5), p('M6 11l-2 6 2 7M11 11l2 6-2 7M17 11l-2 6 2 7M22 11l2 6-2 7')],

  // silnik: dwa cylindry z tłokami i wał korbowy
  silnik: [pr(3, 3, 7, 11), pr(18, 3, 7, 11), p('M3 8h7M18 8h7'), p('M6.5 8l6 11M21.5 8l-6 11'), k(14, 21.5, 3.5)],
  // przekładnia: mała zębatka kręci dużą
  przekladnia: [k(18, 13, 7), k(18, 13, 1.5), p('M18 3.5v2.5M18 20v2.5M8.5 13H11M25 13h2.5M11.3 6.3l1.8 1.8M22.9 17.9l1.8 1.8M24.7 6.3l-1.8 1.8'), k(7, 21, 3.5)],
  // wieża przełożeń: zębatki jedna nad drugą między dwiema belkami
  wieza: [p('M8 2v24M20 2v24'), k(14, 6.5, 3), k(14, 14, 4.5), k(14, 22, 3)],
  // robot machający rękami
  machacz: [pr(8, 12, 12, 11, 2), pr(10, 4, 8, 6, 2), k(12.5, 7, 0.7), k(15.5, 7, 0.7), p('M8 15L3 7M20 15l5-8')],
};
export const IKONY = { ...IKONY_, ...Object.fromEntries(MASZYNY_PLIKI.filter(x => x.ikona).map(x => [x.id, x.ikona])) };
for (const x of MASZYNY_PLIKI) if (x.rodzaj) RODZAJ[x.id] = x.rodzaj;
// baza w galerii: 'korba' (bez baterii, domyślnie) albo 'bateria' (silnik i pojemnik na baterie na pokładzie)
export const ZASILANIE = Object.fromEntries(MASZYNY_PLIKI.filter(x => x.zasilanie).map(x => [x.id, x.zasilanie]));
export const MODELE = {
  lazik: ['Łazik', ({ na }) => {
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 13, sz: 5, wys: 2 });
    for (const z of ['bok:1', 'bok:11']) na('kolo', h, z, { srednica: 64, szer: 2, opona: 'terenowa', felga: 'dziurki' });
    const kab = na('kabina', h, 'gora:3:2', { ksztalt: 'kostka', rozmiar: 4, wys: 2 });
    na('wiezyczka', kab, 'gora:1:2', { srednica: 3, lufy: 'jedna', dl: 3 });
    na('antena', h, 'gora:9:0', { wys: 5, czubek: 'kulka' }, { lustro: true });
    na('chwytak', h, 'gora:11:2', { rodzaj: 'szczypce', dl: 3 });
  }],
  'latajacy-czolg': ['Latający czołg', ({ na }) => {
    const h = na('kadlub', null, null, { ksztalt: 'klin', dl: 12, sz: 5, wys: 3 });
    for (const z of ['bok:1', 'bok:9']) na('kolo', h, z, { srednica: 40, szer: 2, opona: 'gladka', felga: 'pelna' });
    na('skrzydla', h, 'gora:2:2', { ksztalt: 'strzala', rozp: 21, gl: 4 });
    na('wiezyczka', h, 'gora:7:2', { srednica: 3, lufy: 'dwie', dl: 4 });
    na('antena', h, 'gora:8:0', { wys: 3, czubek: 'talerz' }, { lustro: true });
  }],
  'helikopter-potwor': ['Helikopter-potwór', ({ na }) => {
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 12, sz: 5, wys: 3 });
    for (const z of ['bok:1', 'bok:10']) na('kolo', h, z, { srednica: 64, szer: 3, opona: 'terenowa', felga: 'dziurki' });
    na('kabina', h, 'gora:7:2', { ksztalt: 'kopula', rozmiar: 4, wys: 2 });
    na('smiglo', h, 'gora:4:2', { lopaty: 4, dl: 8, maszt: 4 });
    na('pletwa', h, 'gora:0:2', { wys: 3, dl: 2 });
    na('antena', h, 'gora:10:0', { wys: 2, czubek: 'kulka' }, { lustro: true });
  }],
  'rakieta-wyscigowa': ['Rakieta wyścigowa', ({ na }) => {
    const h = na('kadlub', null, null, { ksztalt: 'klin', dl: 16, sz: 3, wys: 3 });
    for (const z of ['bok:2', 'bok:11']) na('kolo', h, z, { srednica: 40, szer: 1, opona: 'gladka', felga: 'pelna' });
    na('skrzydla', h, 'gora:0:1', { ksztalt: 'proste', rozp: 9, gl: 2 });
    na('pletwa', h, 'gora:4:1', { wys: 4, dl: 4 });
    na('kabina', h, 'gora:7:1', { ksztalt: 'kopula', rozmiar: 2, wys: 2 });
    na('antena', h, 'gora:10:1', { wys: 3, czubek: 'gwiazdka' });
  }],
  'lodz-pajak': ['Łódź-pająk', ({ na }) => {
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 10, sz: 7, wys: 2 });
    for (const i of [1, 5, 8]) na('chwytak', h, `gora:${i}:5`, { rodzaj: 'hak', dl: 5 }, { obrot: 1, lustro: true });
    const kab = na('kabina', h, 'gora:2:3', { ksztalt: 'kopula', rozmiar: 2, wys: 1 });
    na('smiglo', h, 'gora:0:3', { lopaty: 3, dl: 2, maszt: 1 });
    na('antena', h, 'gora:6:3', { wys: 4, czubek: 'talerz' });
  }],
  // --- modele z mechanizmami ---
  silnik: ['Silnik dwutłokowy', ({ m, na, naOsi, spnij, sciana, strona }) => {
    // Kolejność płaszczyzn od kadłuba: korba, korbowód, tłok w cylindrze, zewnętrzna ściana. Oś korb kończy się równo
    // z korbami, więc korbowód nigdy nie przechodzi nad osią. Cylindry wiszą na ścianach trzymanych drugą osią.
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 8, sz: 4, wys: 2 });
    const os = na('os', h, 'bok:1', { dlugosc: 6 }), podpora = na('os', h, 'bok:5', { dlugosc: 12 });
    for (const st of [1, -1]) {
      const W = sciana('belka', podpora, 11 * st, 'otw:6', { dl: 7 });
      // ściana ma sięgać nad oś korb: jej otwory 1 i 3 wypadają nad sąsiadami osi
      const xo = m.wSwiecie(h, m.zaczep(h, 'bok:1'), 1).p[0]; let dobrze = false;
      for (const k of [0, 180]) { W.kat = k; m.zmiana(); if (Math.abs(m.wSwiecie(W, m.zaczep(W, 'otw:2'), 1).p[0] - xo) < 1) { dobrze = true; break; } }
      if (!dobrze) throw new Error('ściana silnika nie sięga nad oś');
      const cyl = m.dodaj('cylinder', strona('cylinder', W, 'otw:1', { skok: 3 }, -st), { skok: 3 });
      if (m.elementy.filter(e => e.nalezy === cyl.id).length < 2) { m.usun(cyl.id); const c2 = m.dodaj('cylinder', strona('cylinder', W, 'otw:3', { skok: 3 }, -st), { skok: 3 }); if (m.elementy.filter(e => e.nalezy === c2.id).length < 2) throw new Error('cylinder trzyma się na jednym kołku'); }
      const cylinder = m.elementy.filter(e => e.typ === 'cylinder').pop(), tl = na('tlok', cylinder, 'tor');
      const kr = naOsi('korba', os, 5 * st, { rodzaj: 'otwor', dl: 2 }, { obrot: st === 1 ? 0 : 2 });
      const rod = m.dodaj('belka', strona('belka', kr, 'czop', { dl: 3 }, st), { dl: 3 });
      spnij(rod, 'otw:2', tl, 'sworzen');
    }
    na('antena', h, 'gora:5:1', { wys: 3, czubek: 'kulka' });
  }],
  przekladnia: ['Przekładnia', ({ m, na, naOsi }) => {
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 14, sz: 4, wys: 3 });
    // środkowa oś jest krótka i przesunięta na stronę zębatek, żeby nie wchodziła w koło na sąsiedniej osi
    const o1 = na('os', h, 'bok:8', { dlugosc: 10 }), o2 = na('os', h, 'bok:10', { dlugosc: 6, wysun: -3 }), o3 = na('os', h, 'bok:13', { dlugosc: 10 });
    naOsi('korba', o1, -6, { rodzaj: 'raczka', dl: 2 });
    naOsi('zebatka', o1, 5, { zeby: 8 }); naOsi('zebatka', o2, 2, { zeby: 24 });
    naOsi('zebatka', o2, 5, { zeby: 8 }); naOsi('zebatka', o3, 8, { zeby: 40 });
    naOsi('kolo', o3, -7, { srednica: 48, szer: 2, opona: 'gladka', felga: 'dziurki' });
    na('wiezyczka', h, 'gora:2:1', { srednica: 3, lufy: 'jedna', dl: 3 });
  }],
  machacz: ['Robot machający', ({ m, na, naOsi, spnij, wybor }) => {
    const dlR = wybor([7, 9, 11, 13], 9);
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 10, sz: 4, wys: 4 });
    const os = na('os', h, 'bok:2', { dlugosc: 6 });   // oś kończy się równo z korbami: łączniki chodzą tuż za nimi
    for (const st of [1, -1]) {
      const kr = naOsi('belka-z-osia', os, 5 * st, { dl: 2 }, { obrot: st === 1 ? 0 : 2 });
      const reka = na('belka', h, 'bok:8', { dl: dlR }, { strona: st, luz: true });
      // ręka startuje uniesiona: pętla domknie się obok tego ustawienia
      { let naj = -Infinity, k0 = 0; for (const k of [0, 90, 180, 270]) { reka.kat = k; m.zmiana(); const z = m.wSwiecie(reka, m.zaczep(reka, 'otw:' + (dlR - 1)), 1).p[2]; if (z > naj) { naj = z; k0 = k; } } reka.kat = k0; m.zmiana(); }
      const mj = m.miejsca('belka', null, { dl: 7 }).filter(x => x.el === kr && x.z.id === 'otw:1').sort((a, b) => Math.abs(m.wSwiecie(kr, b.z, b.strona).p[1]) - Math.abs(m.wSwiecie(kr, a.z, a.strona).p[1]))[0];
      const lacznik = m.dodaj('belka', mj, { dl: 7 });
      spnij(lacznik, 'otw:6', reka, 'otw:3');
    }
    // napęd: zębatka na osi rąk i korba z rączką na osi obok, po stronie, gdzie nic się nie rusza
    na('kabina', h, 'gora:3:1', { ksztalt: 'kopula', rozmiar: 2, wys: 2 });
    na('antena', h, 'gora:7:0', { wys: 3, czubek: 'kulka' }, { lustro: true });
  }],
  koparka: ['Koparka', ({ m, na, wybor }) => {
    const h = na('podwozie', null, null, { dl: 12, sz: 9 });
    for (const z of ['bok:2', 'bok:9']) na('kolo', h, z, { srednica: 48, szer: 2, opona: 'traktorowa', felga: 'szprychy' });
    const ob = na('obrotnica', h, 'gora:6:4', { rozmiar: 'duza' });
    const blok = na('kadlub', ob, 'gora:2:3', { ksztalt: 'skrzynia', dl: 4, sz: 3, wys: 2 });
    na('komin', blok, 'gora:0:0');
    const ram = na('ramie', blok, 'bok:3', { dl: 10, ksztalt: wybor(['zwezany', 'prosty'], 'zwezany') }, { strona: 1, luz: true });
    // ramię uniesione i wysunięte od obrotnicy, łyżka zwieszona
    const koniec = e => m.wSwiecie(e, m.zaczep(e, 'otw:9'), 1).p, ustaw = (e, katy, ocena) => { let naj = -Infinity, k0 = 0; for (const k of katy) { e.kat = k; m.zmiana(); const o = ocena(); if (o > naj) { naj = o; k0 = k; } } e.kat = k0; m.zmiana(); };
    ustaw(ram, [30, 150, 210, 330], () => { const p = koniec(ram); return p[2] > 100 ? Math.hypot(p[0], p[1]) : -1; });
    // łyżka po tej stronie ramienia, po której nie wchodzi w nie (sprawdzane ściśle, w każdym ustawieniu łyżki)
    const parL = { szer: wybor([2, 3, 4], 3), dl: wybor([2, 3, 4], 3) }, czysta = e => !m.wchodziWRodzica(e);
    let ly = null;
    for (const mj of m.miejsca('lyzka', null, parL).filter(x => x.el === ram && x.z.id === 'otw:9')) {
      const e = m.dodaj('lyzka', mj, parL); ustaw(e, [0, 90, 180, 270], () => -(m.pudlo(e).min[2] + m.pudlo(e).max[2]));
      if (czysta(e)) { ly = e; break; }
      m.usun(e.id);
    }
    if (!ly) throw new Error('łyżka wchodzi w ramię po obu stronach');
    m.ustawLuz(ly, false);   // łyżka na sztywno: kręcąc się swobodnie, zahaczałaby łopatą o ramię
  }],
  // --- maszyny z samych klocków Technic ---
  wozek: ['Wózek na korbę', ({ m, na, naOsi, wybor, kNaOsi, naped }) => {
    // Rama 5 × 11 stoi bokiem. Strona B: dwie osie z kołami w dolnej belce, a między ramą i kołami przekładnia: korba
    // kręci osią z górną zębatką, ta środkową zębatkę w dolnej belce, a środkowa obie zębatki na osiach kół.
    // Strona A (zawieszenie z prawdziwych części, 4.12.2026): tuż przy ramie belka-wahacz (zwykła belka 11), która wisi
    // luźno na jednym kołku w dolnej belce ramy, moduł obok jej środka, i kołysze się na nim, a koła siedzą na niej
    // symetrycznie do środka ramy — jak wózek tylnych kół ciężarówki. Kołysanie trzymają dwa amortyzatory 6,5, pionowo
    // na obu końcach: dolne oko tłoczyska w końcu belki (belka sięga za osie kół), górne ucho w pionowej belce 5
    // przypiętej dwoma kołkami do końca ramy. Gdy belka się przechyla, jeden amortyzator się ściska, a drugi rozciąga —
    // oba ciągną ją z powrotem do poziomu (skok amortyzatora to moduł, więc belka kołysze się o kilka stopni). Wózek
    // stoi więc na trzech „nogach” (dwa koła strony B i kołek belki) i wszystkie cztery koła zostają na ziemi: gdy koło
    // strony A najedzie na przeszkodę, belka się przechyla, a drugie koło zostaje na ziemi. Koła strony A toczą się same.
    // Koła stoją z obu stron 1–2 moduły od ramy: wózek jest szeroki i nie przewraca się na bok.
    // (Napędzane koła na belce-wahaczu wymagałyby zębatek obiegających środkową — mechanika ich jeszcze nie obraca, więc
    // zęby by na siebie wchodziły.)
    // Przekładnie do losowania: [rozstaw osi kół od środka w otworach, zęby górnej, środkowej, na osiach kół].
    // Przełożenie to zęby górnej do zębów na osiach kół (1:1, wolniej, szybciej).
    const [d, zg, zs, zk] = wybor([[4, 40, 24, 40], [4, 24, 40, 24], [3, 40, 24, 24]], [4, 40, 24, 40]);
    // Koła: największa zębatka w dolnej belce nie może dotykać ziemi, koła przednie i tylne nie mogą się dotykać ani
    // ocierać o oś środkowej zębatki (na niej kołysze się belka-wahacz, więc odległość się nie zmienia), a koła strony A nie
    // mogą wchodzić w silnik nad nimi (jego spód jest 51 jednostek nad osiami kół, a bok 29 od środka). Losujemy tylko
    // z tego zakresu (promień w jednostkach: średnica w mm · 1,25).
    const rMin = Math.max(zs, zk) * 1.25 + 6, rMax = Math.min(20 * d - 15, Math.sqrt(48 * 48 + (20 * d - 29) ** 2) - 3);
    const mm = l => l.filter(s => s * 1.25 >= rMin && s * 1.25 < rMax), co4 = (a, b) => Array.from({ length: (b - a) / 4 + 1 }, (_, i) => a + 4 * i);
    const rodzaje = [['kolo-lego', mm([43, 49, 56, 62])], ['kolo-lego', mm([43, 49, 56, 62])], ['kolo', mm(co4(32, 96))], ['walec-drogowy', mm(co4(32, 80))]].filter(x => x[1].length);
    const [typ, srednice] = wybor(rodzaje, rodzaje[0]), sr = wybor(srednice, srednice.includes(49) ? 49 : srednice[0]);
    const par = typ === 'kolo-lego' ? { srednica: sr } : typ === 'kolo' ? { srednica: sr, szer: 2, opona: wybor(['terenowa', 'szosowa', 'balonowa', 'traktorowa'], 'terenowa'), felga: wybor(['dziurki', 'szprychy', 'gwiazda'], 'szprychy') } : { srednica: sr, szer: 2 };
    // Napęd ręczny siedzi po stronie A obok belki-wahacza, wysoko nad nią (korba ma ramię 2 — dłuższa zahaczałaby
    // o belkę); przy przekładni korba na swojej osi stoi dalej, za kołami strony A.
    const reka = wybor(['korba', 'pokretlo', 'przekladnia'], 'korba');
    const dlK = 2, uchwyt = wybor(['raczka', 'karby'], 'raczka'), dlP = wybor([2, 3], 2);
    const R = na('rama', null, null, { rozmiar: 'r5x11' });
    // szerokość koła w modułach; płaszczyzna przekładni; środki kół strony A (za amortyzatorami) i B (za przekładnią)
    const wk = m.naOsi(typ, m.poprawione(m.czesc({ typ }), par)) || 1, yZ = 20, yA = -(50 + 10 * wk), yB = 30 + 10 * wk;
    const naY = (typ, o, y, par) => naOsi(typ, o, kNaOsi(o, y), par);   // część na osi w miejscu o współrzędnej Y świata
    // oś w otworze zid części r, która sięga od y0 do y1 (współrzędne Y świata, końce osi)
    const osOd = (r, zid, y0, y1) => {
      const dl = Math.round(Math.abs(y1 - y0) / 20), o = na('os', r, zid, { dlugosc: dl }), sr0 = (y0 + y1) / 2;
      for (let w = -dl; w <= dl; w++) { m.ustawParametr(o, 'wysun', w); if (Math.abs(m.uklad().get(o.id).m[13] - sr0) < 1) return o; }
      throw new Error(`oś w ${zid} nie sięga od ${y0} do ${y1}`);
    };
    // osie kół strony B: od ramy przez zębatkę do koła
    for (const i of [5 - d, 5 + d]) { const o = osOd(R, 'bok:' + i + ':0', -10, yB + 10 * wk); naY('zebatka', o, yZ, { zeby: zk }); naY(typ, o, yB, par); }
    // oś środkowej zębatki: od ramy do przekładni (na stronę A nie wychodzi)
    const osS = osOd(R, 'bok:5:0', -10, yZ + 10); naY('zebatka', osS, yZ, { zeby: zs });
    // belka-wahacz strony A (11, otwory od −5 do 5 względem środka ramy): poziomo, luźno na jednym kołku w dolnej belce
    // ramy, moduł obok środka (otwór 4 belki w otworze 4 ramy). Środek ramy zajmuje oś środkowej zębatki, a belka
    // nasadzona na tę oś kręciłaby w jeździe całą przekładnią zamiast się uginać. Osie kół d otworów od środka ramy,
    // w końcach belki amortyzatory.
    const w = na('belka', R, 'bok:4:0', { dl: 11 }, { strona: m.miejsca('belka', null, { dl: 11 }).filter(x => x.el === R && x.z.id === 'bok:4:0' && x.strona).sort((a, b) => m.wSwiecie(R, a.z, a.strona).p[1] - m.wSwiecie(R, b.z, b.strona).p[1])[0].strona });
    w.zaczep = 'otw:4'; m.zmiana(); m.ustawLuz(w, true);
    const xO = i => m.wSwiecie(w, m.zaczep(w, 'otw:' + i)).p;
    let poziomo = false; for (const k of [0, 90, 180, 270]) { w.kat = k; m.zmiana(); if (Math.abs(xO(0)[2] - xO(4)[2]) < 1 && Math.abs(xO(5)[0] - m.wSwiecie(R, m.zaczep(R, 'bok:5:0')).p[0]) < 1) { poziomo = true; break; } }
    if (!poziomo || xO(5)[1] > -15) throw new Error('wahacz wózka nie staje poziomo');   // recenzja 4.12.2026: bez tego krzywy wahacz bez sygnału
    for (const zid of ['otw:' + (5 - d), 'otw:' + (5 + d)]) naY(typ, osOd(w, zid, yA - 10 * wk, -10), yA, par);
    // amortyzatory: na każdym końcu ramy pionowa belka 5 (dwa kołki: otwór końca ramy i róg górnej belki), w jej
    // przedostatnim otworze (2 moduły nad ramą) ucho amortyzatora, a oko tłoczyska w końcu belki-wahacza — amortyzator
    // wisi pionowo, na zewnątrz osi kół, w połowie skoku (rozstaw oczek 6 modułów). Belka 5 jest przypięta otworem 4,
    // żeby amortyzator od razu wisiał w dół (pętla domyka się z ustawienia bliskiego docelowemu).
    const P = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p, xW = P(R, 'konce:1:1')[0];
    for (const [ko, sx] of [['konce:1:1', 1], ['konce:0:1', -1]]) {
      let st = null;
      const dobrze = e => Math.abs(P(e, 'otw:1')[0] - sx * xW) < 1 && P(e, 'otw:1')[2] > 70;
      for (const mj of m.miejsca('belka', null, { dl: 5 }).filter(x => x.el === R && x.z.id === ko && x.strona)) {
        const e = m.dodaj('belka', mj, { dl: 5 }); e.zaczep = 'otw:4'; m.zmiana(); m.ustawLuz(e, false);
        for (let i = 0; i < 4 && !dobrze(e); i++) { m.obroc(e); m.ustawLuz(e, false); }
        if (dobrze(e) && P(e, 'otw:1')[1] < 0) { m.kolki(e); if (m.elementy.filter(x => x.nalezy === e.id).length === 2) { st = e; break; } }
        m.usun(e.id);
      }
      if (!st) throw new Error('pionowa belka pod amortyzator nie staje przy ' + ko);
      const otwB = m.zaczepy(w).find(z => z.typ === 'okragly' && Math.abs(P(w, z.id)[0] - sx * xW) < 1).id;
      amortyzuj({ m }, { ramie: w, otworRamienia: otwB, rama: st, otworRamy: 'otw:1', strona: 1, przekladka: 0, rozmiar: 'r65', stronaTl: -1, stronaRamienia: 1 });
    }
    // oś napędowa w górnej belce, nad środkową: zębatka po stronie B, drugi koniec po stronie A (silnik albo korba)
    const on = na('os', R, 'bok:5:1', { dlugosc: 2, wysun: -1 }); naY('zebatka', on, yZ, { zeby: zg });
    // Napęd: silnik przypięty czołem do górnej belki ramy (dwa kołki) po stronie A, wyjściem na oś napędową. Ręcznie:
    // korba albo pokrętło na tej osi, albo korba na osobnej osi w górnej belce, za kołami strony A, która zębatką 8
    // kręci zębatkę 24 na osi napędowej — trzy obroty korby na jeden obrót osi, wolno i z siłą.
    const idR = R.id, idN = on.id;
    naped(() => { if (!m.silnikNaOs(m.el(idN), { rozmiar: 'sredni', moc: 30 })) throw new Error('silnik nie mieści się na osi napędowej'); }, () => {
      const o = m.el(idN);
      if (reka === 'korba') naY('korba', o, -20, { rodzaj: 'raczka', dl: dlK });
      else if (reka === 'pokretlo') naY('pokretlo', o, -20, { srednica: 3, uchwyt });
      else {
        const yK = yA - 10 * wk - 10, p = osOd(m.el(idR), 'bok:3:1', yK - 10, 10);
        naY('zebatka', o, -20, { zeby: 24 }); naY('zebatka', p, -20, { zeby: 8 }); naY('korba', p, yK, { rodzaj: 'raczka', dl: dlP });
      }
    });
  }],
  wieza: ['Wieża przełożeń 1:625', ({ m, na, naOsi, sciana, wybor, napedNaOsi }) => {
    const stopnie = wybor([2, 3, 3, 4, 4], 4), dlB = { 2: 9, 3: 11, 4: 15 }[stopnie];   // losowana wieża ma 2–4 stopnie (1:25, 1:125, 1:625)
    // dwie belki-ściany; między nimi i po bokach stopnie 8 → 40. Pierwszą oś kręci silnik przypięty do ściany A.
    const A = na('belka', null, null, { dl: dlB }), o1 = na('os', A, 'otw:1', { dlugosc: 10 });   // dłuższa: za ścianą B jest miejsce na korbę
    const B = sciana('belka', o1, 6, 'otw:1', { dl: dlB });
    const otw = [4, 7, 10, 13].slice(0, stopnie), osie = [o1, ...otw.map((i, nr) => na('os', A, 'otw:' + i, { dlugosc: nr === stopnie - 1 ? 10 : 8 }))];
    const k = (os, p) => p;   // miejsca liczone od ściany A (ściana B stoi na 6)
    const plaszczyzny = [2, -2, 4, 2].slice(0, stopnie);
    plaszczyzny.forEach((p, i) => { naOsi('zebatka', osie[i], k(osie[i], p), { zeby: 8 }); naOsi('zebatka', osie[i + 1], k(osie[i + 1], p), { zeby: 40 }); });
    naOsi('belka-z-osia', osie[stopnie], 8, { dl: 3 });   // wskazówka: jeden obrót na 625 obrotów silnika
    napedNaOsi(o1, { rozmiar: 'sredni' });
  }],
  czworonog: ['Czworonóg', ({ m, na, naOsi, spnijStyk, sciana, celuj, przeciecie, xz, wybor, naped }) => {
    // Dwie ściany z belek 15 i rząd pięciu zębatek 24 (osie 1, 4, 7, 10, 13). Silnik kręci środkową osią 7, a ta przez
    // zębatki osiami 4 i 10 — na nich siedzą korby nóg. Każda noga to czworobok: korba, noga, wahacz obracający się luźno
    // na skrajnej osi (1 albo 13) i rama; stopa chodzi pod wahaczem, przednie nogi z przodu, tylne z tyłu.
    // Losowane: długość nóg i wahaczy, chód (kłus: po przekątnej; inochód: obie nogi z jednej strony naraz) i napęd ręczny.
    const [kol, dlN] = wybor([[4, 9], [4, 11], [6, 9]], [4, 9]);   // kolano: otwór nogi i wahacza; dłuższe nogi z kolanem 6 przewracają maszynę
    const klus = wybor([true, true, false], true), reka = wybor(['korba', 'pokretlo', 'przekladnia'], 'korba'), dlK = wybor([2, 3, 4], 3);
    const A = na('belka', null, null, { dl: 15 });
    const os = (i, dl, c) => { const o = na('os', A, 'otw:' + i, { dlugosc: dl }); m.ustawParametr(o, 'wysun', -c); return o; };
    // część na osi w miejscu, które w świecie leży h połówek modułu od środka ściany A (ściana B stoi na 4)
    const wsun = (typ, o, h, par) => { const k = m.wolneNaOsi(o, 1).find(x => Math.abs(m.wSwiecie(o, m.zaczep(o, 'poz:' + x)).p[1] - h * 10) < 1); if (k === undefined) throw new Error(`brak miejsca dla ${typ} na wysokości ${h}`); return naOsi(typ, o, k, par); };
    // osie kończą się równo z korbą albo wahaczem; tylna przy korbie przez przekładnię wychodzi za nogi strony B
    const osie = [os(1, 5, 2), os(4, 5, 2), os(7, 4, 1), os(10, 5, 2), reka === 'przekladnia' ? os(13, 8, 5) : os(13, 5, 2)];
    sciana('belka', osie[0], 2, 'otw:1', { dl: 15 });
    for (const o of osie) wsun('zebatka', o, 2, { zeby: 24 });
    const P = (znak, n) => (znak === 1 ? 4 + 2 * n : -2 * n);   // n-ta płaszczyzna na zewnątrz ściany
    new Mechanika(m).przelicz();
    const korby = [-1, 1].map(znak => [1, 3].map(nr => wsun('belka-z-osia', osie[nr], P(znak, 1), { dl: 2 })));
    const kierunek = kr => { const a = xz(kr, 'otw:1'), b = xz(kr, 'piasta'); return Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI; };
    const roz = (a, b) => Math.abs((((kierunek(a) - kierunek(b)) % 360) + 540) % 360 - 180);   // kąt między korbami, 0…180
    // Lewa korba stoi naprzeciw prawej. Przednia i tylna noga są swoimi odbiciami, więc przy korbach w tę samą stronę
    // stawiają stopy na zmianę: wtedy razem idą nogi po przekątnej (kłus). Korby naprzeciw — razem idą nogi z jednej
    // strony (inochód). Oś 10 obracamy o całe zęby, żeby zębatki dalej pasowały.
    const chce = klus ? 0 : 180;
    for (let i = 0; i < 24 && Math.abs(roz(korby[0][0], korby[0][1]) - chce) > 0.1; i++) { osie[3].kat = ((osie[3].kat || 0) + 15) % 360; m.zmiana(); }
    for (const ktora of [0, 1]) for (let i = 0; i < 4 && Math.abs(roz(korby[0][ktora], korby[1][ktora]) - 180) > 0.1; i++) m.obroc(korby[1][ktora]);
    const fazy = () => Math.abs(roz(korby[0][0], korby[0][1]) - chce) < 0.1 && roz(korby[0][0], korby[1][0]) > 179.9 && roz(korby[0][1], korby[1][1]) > 179.9;
    if (!fazy()) throw new Error('korby nie stają tak, jak trzeba');
    [-1, 1].forEach((znak, st) => {
      for (const [ktora, ow] of [[0, 0], [1, 4]]) {
        // czop: oś w otworze korby, wystaje tylko na zewnątrz; niesie nogę i tulejkę, która ją trzyma
        const czop = na('os', korby[st][ktora], 'otw:1', { dlugosc: 3 });
        { const y = w => { m.ustawParametr(czop, 'wysun', w * 2); return m.wSwiecie(czop, m.zaczep(czop, 'poz:0')).p[1] * znak; }; if (y(1) > y(-1)) y(1); }
        const noga = wsun('belka', czop, P(znak, 2), { dl: dlN }), wahacz = wsun('belka', osie[ow], P(znak, 1), { dl: kol + 1 });
        // kolano (wspólny otwór nogi i wahacza) pod osiami: od razu ustawiamy obie części tak, jak mają stać
        const kolano = przeciecie(xz(czop, 'poz:0'), kol * 20, xz(osie[ow], 'poz:0'), kol * 20)[0];
        celuj(noga, 'otw:' + kol, kolano); celuj(wahacz, 'otw:' + kol, kolano);
        spnijStyk(wahacz, 'otw:' + kol, noga, 'otw:' + kol);
        if (xz(noga, 'otw:' + (dlN - 1))[1] > -100) throw new Error('noga nie stoi stopą w dół');
        wsun('tulejka', czop, P(znak, 3));
      }
    });
    if (!fazy()) throw new Error('spinanie nóg przestawiło korby');
    // Napęd: silnik przypięty czołem do ściany A (dwa kołki obok środkowej osi), wyjściem na środkową oś. Ręcznie: korba
    // albo pokrętło na tej samej osi (mieszczą się tylko małe — dalej chodzą korby nóg) albo korba na tylnej osi, która
    // kręci środkową przez zębatki 24 – 24 – 24.
    const id7 = osie[2].id, id13 = osie[4].id;
    naped(() => { if (!m.silnikNaOs(m.el(id7), { rozmiar: 'sredni', moc: 30 })) throw new Error('silnik nie mieści się na osi napędowej'); }, () => {
      if (reka === 'korba') wsun('korba', m.el(id7), -2, { rodzaj: 'raczka', dl: 2 });
      else if (reka === 'pokretlo') wsun('pokretlo', m.el(id7), -2, { srednica: 3, uchwyt: 'raczka' });
      else wsun('korba', m.el(id13), 12, { rodzaj: 'raczka', dl: dlK });
    });
  }],
  ...Object.fromEntries(MASZYNY_PLIKI.map(x => [x.id, [x.nazwa, x.buduj]])),
};


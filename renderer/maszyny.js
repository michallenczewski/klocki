// Maszyny: gotowe modele budowane tymi samymi krokami co w oknie (dodaj, przypnij, zepnij). Korzysta z nich skrypt
// scripts/gotowe-modele.mjs (zapisuje pliki do katalog/modele) i „Losuj” (losuj.js), który dobiera wymiary generatorem r.
// Bez okna — działa też w node.
import { Model } from './model.js';
import { Mechanika } from './mechanika.js';

// r: generator losowy (losuj.js) — gdy jest, maszyny dobierają nim swoje wymiary; bez niego budują się zawsze tak samo
export function budowa(kat, r) {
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
  return { r, wybor, m, na, naOsi, spnij, sciana, strona, ustaw, silnikNa, kNaOsi, celuj, przeciecie, xz, spnijStyk };
}

// do której grupy w galerii należy maszyna
export const RODZAJ = { lazik: 'jezdzi', 'latajacy-czolg': 'jezdzi', 'helikopter-potwor': 'jezdzi', 'rakieta-wyscigowa': 'jezdzi', 'lodz-pajak': 'jezdzi', koparka: 'jezdzi', szprychy: 'jezdzi', pelzak: 'jezdzi',
  wozek: 'jezdzi', czworonog: 'chodzi', szescionog: 'chodzi', strandbeest: 'chodzi', silnik: 'pracuje', przekladnia: 'pracuje', wieza: 'pracuje', machacz: 'pracuje' };
// ikony maszyn do galerii: proste kreski w polu 28 × 28, jak ikony części na półce
const k = (cx, cy, r) => ['circle', { cx, cy, r }], p = d => ['path', { d }], pr = (x, y, width, height, rx = 1) => ['rect', { x, y, width, height, rx }];
export const IKONY = {
  lazik: [pr(6, 10, 16, 6, 2), k(9, 20, 3.5), k(19, 20, 3.5), p('M19 10V4')],
  'latajacy-czolg': [p('M5 16l4-5h12l2 5z'), k(9, 20.5, 3), k(19, 20.5, 3), p('M3 8h22')],
  'helikopter-potwor': [pr(8, 11, 12, 6, 2), k(8, 20, 4), k(20, 20, 4), p('M14 11V6M6 6h16')],
  'rakieta-wyscigowa': [p('M3 17h18l4-3-4-3H7z'), k(9, 21, 2.5), k(19, 21, 2.5), p('M7 11V5l4 6')],
  'lodz-pajak': [p('M4 11h20l-3 6H7z'), p('M8 17l-3 6M14 17v6M20 17l3 6')],
  koparka: [k(8, 21, 3), k(17, 21, 3), pr(6, 12, 8, 6), p('M14 14l7-7 3 5-2 3')],
  wozek: [pr(5, 9, 18, 7), k(9, 20.5, 3.5), k(19, 20.5, 3.5), pr(11, 11, 6, 3, 0.5)],
  pelzak: [pr(5, 7, 18, 5), k(9, 17, 4), k(19, 17, 4), p('M6 20l-3 4M22 20l3 4')],
  szprychy: [p('M8 14h12'), p('M8 7v14M1.5 14h13'), p('M20 7v14M13.5 14h13')],
  czworonog: [p('M4 9h20'), p('M7 9l-3 13M11 9l2 13M17 9l-2 13M21 9l3 13')],
  szescionog: [p('M3 9h22'), p('M5 9l-2 13M9 9l2 13M13 9l-2 13M15 9l2 13M19 9l-2 13M23 9l2 13')],
  strandbeest: [p('M4 10l8-5 8 5-8 5z'), p('M12 15l-5 8M12 15l6 8'), p('M20 10l4 6-6 7')],
  silnik: [k(14, 20, 4), pr(4, 4, 6, 10), pr(18, 4, 6, 10), p('M7 14l4.5 3.5M21 14l-4.5 3.5')],
  przekladnia: [k(8, 18, 3.5), k(18.5, 13, 7), k(18.5, 13, 1.5)],
  wieza: [p('M8 3v22M20 3v22'), k(14, 9, 4), k(14, 19, 5)],
  machacz: [pr(8, 13, 12, 10), p('M8 15L3 6M20 15l5-9'), k(14, 9, 2.5)],
};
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
    const mj = m.miejsca('lyzka').filter(x => x.el === ram && x.z.id === 'otw:9')[0]; if (!mj) throw new Error('brak miejsca na łyżkę');
    const ly = m.dodaj('lyzka', mj, { szer: wybor([2, 3, 4], 3), dl: wybor([2, 3, 4], 3) });
    ustaw(ly, [0, 90, 180, 270], () => -(m.pudlo(ly).min[2] + m.pudlo(ly).max[2]));
  }],
  // --- maszyny z samych klocków Technic ---
  wozek: ['Wózek z silnikiem', ({ m, na, naOsi, wybor }) => {
    // rama jako bok wózka, dwie osie z kołami po obu stronach spięte zębatkami (40 – 24 – 40), silnik na końcu przedniej osi
    const r = na('rama', null, null, { rozmiar: wybor(['r5x11', 'r5x11', 'r7x11'], 'r5x11') });
    const typ = wybor(['kolo-lego', 'kolo-lego', 'kolo', 'walec-drogowy'], 'kolo-lego');
    const par = typ === 'kolo-lego' ? { srednica: wybor([43, 49, 56, 62], 56) } : typ === 'kolo' ? { srednica: wybor([40, 48, 56, 64], 56), szer: 2, opona: wybor(['terenowa', 'szosowa', 'balonowa', 'traktorowa'], 'terenowa'), felga: wybor(['dziurki', 'szprychy', 'gwiazda'], 'szprychy') } : { srednica: wybor([40, 48, 56], 48), szer: 2 };
    const osie = [1, 9].map(i => na('os', r, 'bok:' + i + ':0', { dlugosc: 10 }));
    const sro = na('os', r, 'bok:5:0', { dlugosc: 2, wysun: -1 }); naOsi('zebatka', sro, 1, { zeby: 24 });
    for (const o of osie) {
      naOsi('zebatka', o, 2, { zeby: 40 });
      const w = m.naOsi(typ, m.poprawione(m.czesc({ typ }), par)) || 1, wolne = m.wolneNaOsi(o, w);
      const kp = Math.min(...wolne.filter(k => k > 0)), kn = Math.max(...wolne.filter(k => k < 0));
      if (!Number.isFinite(kp) || !Number.isFinite(kn)) throw new Error('koło nie mieści się na osi');
      naOsi(typ, o, kp, par); naOsi(typ, o, kn, par);
    }
    const mj = m.miejsca('silnik').find(x => x.el === osie[0] && x.z.k < 0); if (!mj) throw new Error('brak miejsca na silnik');
    m.dodaj('silnik', mj, { rozmiar: wybor(['sredni', 'l'], 'sredni'), moc: 30 });
  }],
  wieza: ['Wieża przełożeń 1:625', ({ m, na, naOsi, sciana, wybor }) => {
    const stopnie = wybor([2, 3, 3, 4, 4], 4), dlB = { 2: 9, 3: 11, 4: 15 }[stopnie];   // losowana wieża ma 2–4 stopnie (1:25, 1:125, 1:625)
    const s = na('silnik', null, null, { rozmiar: 'sredni' });
    const o1 = na('os', s, 'wyjscie', { dlugosc: 8 });
    // dwie belki-ściany na osi silnika, stojące pionowo; między nimi i po bokach cztery stopnie 8 → 40
    const A = sciana('belka', o1, -2, 'otw:1', { dl: dlB }, 90), B = sciana('belka', o1, 4, 'otw:1', { dl: dlB }, 90);
    const otw = [4, 7, 10, 13].slice(0, stopnie), osie = [o1, ...otw.map((i, nr) => na('os', A, 'otw:' + i, { dlugosc: nr === stopnie - 1 ? 10 : 8 }))];
    const k = (os, p) => (os === o1 ? p - 2 : p);   // miejsca liczone od ściany A
    const plaszczyzny = [2, -2, 4, 2].slice(0, stopnie);
    plaszczyzny.forEach((p, i) => { naOsi('zebatka', osie[i], k(osie[i], p), { zeby: 8 }); naOsi('zebatka', osie[i + 1], k(osie[i + 1], p), { zeby: 40 }); });
    naOsi('belka-z-osia', osie[stopnie], 8, { dl: 3 });   // wskazówka: jeden obrót na 625 obrotów silnika
  }],
  czworonog: ['Czworonóg', ({ m, na, naOsi, spnij, sciana, strona, silnikNa, kNaOsi }) => {
    const A = na('belka', null, null, { dl: 15 });
    // Pięć osi co trzy otwory: nogi na pierwszej i ostatniej, między nimi trzy zębatki pośrednie. Ściana A jest w zerze,
    // zębatki w +2, ściana B w +4, korby w −2 i +6, nogi w −4 i +8. Osie nóg kończą się równo z korbami, a osie
    // pośrednie nie wychodzą poza ściany — żadna oś nie przechodzi przez płaszczyzny, w których chodzą nogi i wahacze.
    const otwory = [1, 4, 7, 10, 13], W = -2;   // W: która współrzędna osi siedzi w otworze ściany A (środek osi jest w +2)
    // Napęd: silnik przypięty czołem do ściany A (dwa kołki w otworach obok środkowej osi); środkowa oś wychodzi
    // prosto z wyjścia silnika, przechodzi przez obie ściany i niesie środkową zębatkę.
    const sil = silnikNa(A, 'otw:7', 'otw:6', -1, { rozmiar: 'sredni', moc: 30 });
    const osie = otwory.map((i, nr) => (nr === 2 ? na('os', sil, 'wyjscie', { dlugosc: 4 }) : na('os', A, 'otw:' + i, nr === 0 || nr === 4 ? { dlugosc: 5, wysun: W } : { dlugosc: 3, wysun: W })));
    const yA = m.wSwiecie(A, m.zaczep(A, 'otw:7')).p[1];
    const poz = (os, swiat) => (os.rodzic === sil.id ? kNaOsi(os, yA + swiat * 10) : swiat + m.wysun(os));   // miejsce na osi liczone od ściany A
    const B = sciana('belka', osie[0], poz(osie[0], 4), 'otw:1', { dl: 15 });
    osie.forEach(o => naOsi('zebatka', o, poz(o, 2), { zeby: 24 }));
    const kierunek = kr => { const a = m.wSwiecie(kr, m.zaczep(kr, 'piasta')).p, b = m.wSwiecie(kr, m.zaczep(kr, 'otw:1'), 1).p; return Math.atan2(b[2] - a[2], b[0] - a[0]); };
    [0, 4].forEach((nr, ktora) => {
      const o = osie[nr], wah = otwory[nr] + (nr === 4 ? -4 : 4);   // wahacz cztery otwory od osi (przy ostatniej — do środka): mija korbę
      for (const [sc, kk, znak] of [[A, -2, -1], [B, 6, 1]]) {
        const kr = naOsi('belka-z-osia', o, poz(o, kk), { dl: 2 });
        // nogi po przekątnej idą razem: korba ma wskazywać w górę albo w dół — ustawiamy pomiarem, nie zgadywaniem
        const chce = (ktora === 0) === (znak === 1) ? Math.PI / 2 : -Math.PI / 2;
        for (let i = 0; i < 4 && Math.abs(Math.atan2(Math.sin(kierunek(kr) - chce), Math.cos(kierunek(kr) - chce))) > 0.2; i++) m.obroc(kr);
        const wahacz = m.dodaj('belka', strona('belka', sc, 'otw:' + wah, { dl: 5 }, znak), { dl: 5 }); m.ustawLuz(wahacz, true);
        const noga = m.dodaj('belka', strona('belka', kr, 'otw:1', { dl: 9 }, znak), { dl: 9 });
        // pętla nogi domyka się na dwa sposoby (stopą w dół albo w górę): próbujemy ustawień wyjściowych, aż stopa jest pod ramą
        const katy = [0, 45, 90, 135, 180, 225, 270, 315]; let stoi = false;
        for (const kn of katy) { for (const kw of katy) {
          noga.kat = kn; wahacz.kat = kw; m.zmiana();
          let sp; try { sp = spnij(wahacz, 'otw:4', noga, 'otw:3'); } catch (e) { continue; }
          if (m.wSwiecie(noga, m.zaczep(noga, 'otw:8'), 1).p[2] < -100) { stoi = true; break; }
          m.rozepnij(sp.id);
        } if (stoi) break; }
        if (!stoi) throw new Error('noga nie chce stanąć stopą w dół');
      }
    });
  }],
  pelzak: ['Pełzak', ({ m, na, naOsi, wybor }) => {
    const lapy = wybor(['r4_4', 'r4_4', 'r6_4'], 'r4_4');
    const r = na('rama', null, null, { rozmiar: 'r5x11' });
    // środkowa oś jest krótka (tylko koło pośrednie): łapy kręcą się tuż obok i nie mogą na nią trafić
    const osie = [1, 5, 9].map(i => na('os', r, 'bok:' + i + ':0', i === 5 ? { dlugosc: 2, wysun: -1 } : { dlugosc: 8 }));
    naOsi('zebatka', osie[1], 1, { zeby: 24 });   // koło pośrednie: przednie i tylne łapy kręcą się w tę samą stronę
    for (const o of [osie[0], osie[2]]) for (const kk of [2, -2]) {
      const z = naOsi('zebatka', o, kk, { zeby: 40 });
      // wygięta belka przypięta dwoma kołkami do otworów zębatki, po zewnętrznej stronie
      const mj = m.miejsca('belka-katowa', null, { rozmiar: lapy }).filter(x => x.el === z && x.z.id === 'otw:0' && x.strona).sort((a, b) => (m.wSwiecie(z, b.z, b.strona).p[1] - m.wSwiecie(z, a.z, a.strona).p[1]) * kk)[0];
      if (!mj) throw new Error('brak otworu w zębatce 40');
      const lapa = m.dodaj('belka-katowa', mj, { rozmiar: lapy });
      m.zmienOtwor(lapa, 1);
      for (let i = 0; i < 4 && m.elementy.filter(e => e.nalezy === lapa.id).length < 2; i++) m.obroc(lapa);
      if (m.elementy.filter(e => e.nalezy === lapa.id).length < 2) throw new Error('łapa pełzaka trzyma się na jednym kołku');
      if (kk < 0) { m.obroc(z); m.obroc(z); }   // łapy lewe i prawe naprzemiennie
    }
    naOsi('korba', osie[0], 7, { rodzaj: 'raczka', dl: 2 });   // korba na przedniej osi, za łapą
  }],
  szprychy: ['Pojazd na szprychach', ({ m, na, naOsi, sciana, strona }) => {
    // dwie ściany z belek 15, między nimi rząd pięciu zębatek 24 (przód i tył kręcą się w tę samą stronę);
    // miejsca na osiach liczymy w połówkach modułu od środka ściany A (ściana B stoi na 4), c to środek osi
    const A = na('belka', null, null, { dl: 15 }), srodek = new Map();
    const os = (i, dl, c) => { const o = na('os', A, 'otw:' + i, { dlugosc: dl }); m.ustawParametr(o, 'wysun', -c); srodek.set(o, c); return o; };
    const wsun = (typ, o, h, par, opc) => naOsi(typ, o, h - srodek.get(o), par, opc);
    const osie = [os(1, 11, 2), os(4, 5, 2), os(7, 9, 6), os(10, 5, 2), os(13, 11, 2)];
    sciana('belka', osie[0], 4 - 2, 'otw:1', { dl: 15 });
    for (const o of osie) { wsun('zebatka', o, 2, { zeby: 24 }); wsun('tulejka', o, -2); wsun('tulejka', o, 6); }
    // koło ze szprych: zębatka 40 jest piastą, po obu jej stronach belka 9 na dwóch kołkach, jedna w poprzek
    // drugiej. Szprycha sięga 4,5 modułu od osi, a sąsiednie osie są 6 modułów dalej — nie przechodzi nad osią korby
    for (const o of [osie[0], osie[4]]) for (const znak of [-1, 1]) {
      const z = wsun('zebatka', o, znak === 1 ? 10 : -6, { zeby: 40 });
      for (const [otw, st] of [['otw:0', -1], ['otw:1', 1]]) {
        const b = m.dodaj('belka', strona('belka', z, otw, { dl: 9 }, st), { dl: 9 });
        for (let i = 0; i < 3; i++) m.zmienOtwor(b, 1);   // przypięta czwartym otworem: środek belki wypada na osi
        const dobrze = () => { const p = m.pudlo(b), q = m.pudlo(z); return m.elementy.filter(e => e.nalezy === b.id).length === 2 && [0, 2].every(i => Math.abs(p.min[i] + p.max[i] - q.min[i] - q.max[i]) < 1); };
        for (let i = 0; i < 4 && !dobrze(); i++) m.obroc(b);
        if (!dobrze()) throw new Error('szprycha nie siedzi środkiem na osi na dwóch kołkach');
      }
    }
    wsun('korba', osie[2], 14, { rodzaj: 'raczka', dl: 2 });
    // tylne koła o pół kroku szprych (45° to trzy zęby zębatki 24): zawsze któraś szprycha stoi na ziemi
    new Mechanika(m).przelicz(); osie[4].kat = ((osie[4].kat || 0) + 45) % 360; m.zmiana();
  }],
  szescionog: ['Sześcionóg', ({ m, na, naOsi, spnijStyk, sciana, celuj, przeciecie, xz }) => {
    // Dwie ściany z belek 15 i rząd pięciu zębatek 24 jak w czworonogu. Korby siedzą na osiach 4 i 10, wahacze obracają się
    // luźno na osiach 1, 7 i 13 — stopa chodzi pod osią swojego wahacza, więc trzy nogi z każdej strony mają osobne miejsce.
    // Czop korby przy osi 4 niesie dwie nogi (do osi 1 i do osi 7): jedna jest odbiciem drugiej, więc chodzą na zmianę.
    const A = na('belka', null, null, { dl: 15 });
    const os = (i, dl, c) => { const o = na('os', A, 'otw:' + i, { dlugosc: dl }); m.ustawParametr(o, 'wysun', -c); return o; };
    // część na osi w miejscu, które w świecie leży h połówek modułu od środka ściany A (ściana B stoi na 4)
    const wsun = (typ, o, h, par) => { const k = m.wolneNaOsi(o, 1).find(x => Math.abs(m.wSwiecie(o, m.zaczep(o, 'poz:' + x)).p[1] - h * 10) < 1); if (k === undefined) throw new Error(`brak miejsca dla ${typ} na wysokości ${h}`); return naOsi(typ, o, k, par); };
    const osie = [os(1, 5, 2), os(4, 5, 2), os(7, 12, 3), os(10, 5, 2), os(13, 5, 2)];   // osie kończą się równo z korbą albo wahaczem
    sciana('belka', osie[0], 2, 'otw:1', { dl: 15 });
    for (const o of osie) wsun('zebatka', o, 2, { zeby: 24 });
    const P = (znak, n) => (znak === 1 ? 4 + 2 * n : -2 * n);   // n-ta płaszczyzna na zewnątrz ściany
    // Korby: po dwie na osiach 4 i 10. Lewa stoi naprzeciw prawej, a oś 10 jest pół obrotu za osią 4 (o całe zęby, żeby
    // zębatki dalej pasowały) — sąsiednie nogi chodzą na zmianę, trójkami.
    new Mechanika(m).przelicz();
    const korby = [-1, 1].map(znak => [1, 3].map(nr => wsun('belka-z-osia', osie[nr], P(znak, 1), { dl: 2 })));
    const kierunek = kr => { const a = xz(kr, 'otw:1'), b = xz(kr, 'piasta'); return Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI; };
    const naprzeciw = (a, b) => Math.abs(Math.abs((((kierunek(a) - kierunek(b)) % 360) + 540) % 360 - 180) - 180) < 0.1;
    for (let i = 0; i < 24 && !naprzeciw(korby[0][0], korby[0][1]); i++) { osie[3].kat = ((osie[3].kat || 0) + 15) % 360; m.zmiana(); }
    for (const ktora of [0, 1]) for (let i = 0; i < 4 && !naprzeciw(korby[0][ktora], korby[1][ktora]); i++) m.obroc(korby[1][ktora]);
    const fazy = () => naprzeciw(korby[0][0], korby[0][1]) && naprzeciw(korby[0][0], korby[1][0]) && naprzeciw(korby[1][0], korby[1][1]);
    if (!fazy()) throw new Error('korby nie stają naprzeciw siebie');
    [-1, 1].forEach((znak, s) => {
      for (const [ktora, ile, nogi] of [[0, 4, [[0, 2, 1], [2, 3, 4]]], [1, 3, [[4, 2, 1]]]]) {
        // czop: oś w otworze korby, wystaje tylko na zewnątrz (oś korby kończy się na korbie — noga przechodzi nad nią)
        const czop = na('os', korby[s][ktora], 'otw:1', { dlugosc: ile });
        { const y = w => { m.ustawParametr(czop, 'wysun', w * (ile - 1)); return m.wSwiecie(czop, m.zaczep(czop, 'poz:0')).p[1] * znak; }; if (y(1) > y(-1)) y(1); }
        for (const [ow, pn, pw] of nogi) {   // oś wahacza, płaszczyzna nogi, płaszczyzna wahacza
          const noga = wsun('belka', czop, P(znak, pn), { dl: 9 }), wahacz = wsun('belka', osie[ow], P(znak, pw), { dl: 5 });
          // kolano (wspólny otwór nogi i wahacza) pod osiami: od razu ustawiamy obie części tak, jak mają stać
          const kolano = przeciecie(xz(czop, 'poz:0'), 80, xz(osie[ow], 'poz:0'), 80)[0];
          celuj(noga, 'otw:4', kolano); celuj(wahacz, 'otw:4', kolano);
          spnijStyk(wahacz, 'otw:4', noga, 'otw:4');
          if (xz(noga, 'otw:8')[1] > -100) throw new Error('noga nie stoi stopą w dół');
        }
        wsun('tulejka', czop, P(znak, ile));   // tulejka na końcu czopa trzyma nogi
      }
    });
    wsun('korba', osie[2], P(1, 5), { rodzaj: 'raczka', dl: 2 });
    if (!fazy()) throw new Error('spinanie nóg przestawiło korby');
  }],
  strandbeest: ['Noga Jansena', ({ m, na, naOsi, celuj, xz, spnijStyk }) => {
    // Dwie nogi Theo Jansena (Strandbeest) na jednym czopie korby, jedna odbiciem drugiej. Wymiary w modułach: „święte
    // liczby” Jansena przeskalowane do korby 2 i zaokrąglone tak, żeby stopa miała długi płaski spód toru:
    // a 5, l 1 (otwory ramy 5 × 11), b 6, c 4, d 6, e 6, f 6, g 6, h 8, i 6, j 8, k 7.
    const W = { b: 6, c: 4, d: 6, e: 6, f: 6, g: 6, h: 8, i: 6, j: 8, k: 7 };
    // pręt: od węzła, którym jest przypięty, do drugiego. Węzły: P czop korby, B stały punkt ramy, U górny, D boczny,
    // L dolny, G kolano, F stopa. Trójkąty b–d–e i g–h–i są z trzech belek (sztywne po spięciu).
    const PRETY = { j: 'PU', k: 'PL', b: 'BU', d: 'BD', c: 'BL', e: 'UD', f: 'DG', g: 'LG', i: 'LF', h: 'GF' };
    const SPIECIA = [['j', 'b', 'U'], ['e', 'd', 'D'], ['c', 'k', 'L'], ['f', 'g', 'G'], ['h', 'i', 'F']];
    // Płaszczyzny (1 = przy ramie) dobrane tak, żeby w żadnej dwie belki się nie spotkały, a w każdym węźle belki leżały
    // w kolejnych płaszczyznach; rodzice: do której belki przypięty jest pręt, który nie siedzi na osi.
    const NOGI = [
      { strona: -1, os: 'konce:0:1', osDl: 4, warstwy: { j: 2, k: 4, b: 1, d: 2, c: 3, e: 3, f: 4, g: 5, i: 2, h: 3 }, rodzice: { e: 'j', f: 'e', g: 'k', i: 'c', h: 'f' } },
      { strona: 1, os: 'konce:1:1', osDl: 5, warstwy: { j: 3, k: 5, b: 2, d: 3, c: 4, e: 4, f: 2, g: 3, i: 2, h: 1 }, rodzice: { e: 'j', f: 'd', g: 'c', i: 'g', h: 'f' } },
    ];
    const rama = na('rama', null, null, { rozmiar: 'r5x11' });
    // część na osi w n-tej płaszczyźnie od ramy
    const wsun = (typ, o, n, par) => { const k = m.wolneNaOsi(o, 1).find(x => Math.abs(m.wSwiecie(o, m.zaczep(o, 'poz:' + x)).p[1] - n * 20) < 1); if (k === undefined) throw new Error(`brak miejsca dla ${typ} w płaszczyźnie ${n}`); return naOsi(typ, o, k, par); };
    // oś, która wystaje z otworu tylko na stronę nóg
    const wystaw = (o, ile) => { const y = w => { m.ustawParametr(o, 'wysun', w * ile); return m.wSwiecie(o, m.zaczep(o, 'poz:0')).p[1]; }; if (y(1) > y(-1)) y(1); return o; };
    const osO = na('os', rama, 'bok:5:1', { dlugosc: 3 });
    wsun('korba', osO, -1, { rodzaj: 'raczka', dl: 2 });
    const korba = wsun('belka-z-osia', osO, 1, { dl: 3 });
    const czop = wystaw(na('os', korba, 'otw:2', { dlugosc: 6 }), 5);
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
    for (const noga of NOGI) {
      const osB = wystaw(na('os', rama, noga.os, { dlugosc: noga.osDl }), noga.osDl - 1), s = noga.strona;
      // noga prawa to odbicie lewej: liczymy ją jak lewą i odbijamy z powrotem
      const doNogi = p => [(p[0] - O[0]) / 20 * -s, (p[1] - O[1]) / 20], doSwiata = p => [O[0] + p[0] * 20 * -s, O[1] + p[1] * 20];
      const cel = wezly(doNogi(xz(czop, 'poz:0')), doNogi(xz(osB, 'poz:0'))), cz = {};
      const otwor = (n, wezel) => (PRETY[n][0] === wezel ? 'otw:0' : 'otw:' + W[n]), belka = n => ({ dl: W[n] + 1 + W[n] % 2 });
      for (const n of Object.keys(PRETY)) {
        const r = noga.rodzice[n], w = noga.warstwy[n];
        if (!r) cz[n] = wsun('belka', PRETY[n][0] === 'P' ? czop : osB, w, belka(n));
        else {   // przypięty jednym kołkiem do końca otworu rodzica od strony swojej płaszczyzny
          const z = m.zaczep(cz[r], otwor(r, PRETY[n][0])), st = [1, -1].find(x => (m.wSwiecie(cz[r], z, x).p[1] - m.wSwiecie(cz[r], z).p[1]) * (w - noga.warstwy[r]) > 0);
          cz[n] = m.dodaj('belka', { el: cz[r], z, strona: st }, belka(n)); m.ustawLuz(cz[n], true);
        }
        if (Math.abs(m.wSwiecie(cz[n], m.zaczep(cz[n], 'otw:0')).p[1] - w * 20) > 1) throw new Error(`pręt ${n} nie leży w swojej płaszczyźnie`);
        const brak = celuj(cz[n], otwor(n, PRETY[n][1]), doSwiata(cel[PRETY[n][1]]));
        if (brak > 0.5) throw new Error(`pręt ${n} nie sięga do węzła ${PRETY[n][1]} (${brak.toFixed(1)})`);
      }
      for (const [a, b, wezel] of SPIECIA) spnijStyk(cz[a], otwor(a, wezel), cz[b], otwor(b, wezel));
    }
    wsun('tulejka', czop, 6);   // trzyma pręty na czopie
  }],
};


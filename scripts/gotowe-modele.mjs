// Gotowe modele (renderer/katalog/modele/): budowane tymi samymi krokami co w oknie, żeby po zmianie katalogu albo formatu
// dało się je odtworzyć. node scripts/gotowe-modele.mjs — zapisuje pliki i wypisuje ostrzeżenia (ma ich nie być).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../renderer/katalog.js';
import { Model } from '../renderer/model.js';
import { Mechanika } from '../renderer/mechanika.js';

const R = fileURLToPath(new URL('../renderer/', import.meta.url));
const kat = await K.wczytajKatalog(async u => JSON.parse(readFileSync(join(R, u), 'utf8')));

function budowa() {
  const m = new Model(kat);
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
    if (process.env.SZCZEGOLY) console.log('  spięcie:', m.otworyDoSpiecia(a).filter(x => x.z.id === za).map(x => x.strona + ':' + x.p.map(Math.round)), '/', m.otworyDoSpiecia(b).filter(x => x.z.id === zb).map(x => x.strona + ':' + x.p.map(Math.round)), 'luz', m.luzny(a), m.luzny(b), 'rodzice', a.rodzic, a.zaczepRodzica, b.rodzic, b.zaczepRodzica);
    throw new Error(`spięcie ${a.typ} ${za} z ${b.typ} ${zb} się nie udało`);
  };
  // druga ściana: belka nasadzona na oś otworem zid, na sztywno, pod kątem kat
  const sciana = (typ, os, k, zid, par, kat = 0) => { const e = naOsi(typ, os, k, par); e.zaczep = zid; e.kat = kat; e.lustro = false; m.ustawLuz(e, false); return e; };
  // strona otworu zid części e, po której przypięta część typ stanie dalej (znak = 1) albo bliżej (−1) w kierunku osi Y świata
  const strona = (typ, e, zid, par, znak) => { const l = m.miejsca(typ, null, par).filter(x => x.el === e && x.z.id === zid && x.strona).sort((a, b) => (m.wSwiecie(e, b.z, b.strona).p[1] - m.wSwiecie(e, a.z, a.strona).p[1]) * znak); if (!l.length) throw new Error(`brak wolnej strony ${zid} dla ${typ}`); return l[0]; };
  // ustawia kąt luźnej części tak, żeby ocena() była największa (pętla domknie się obok tego ustawienia)
  const ustaw = (e, ocena, katy = [0, 45, 90, 135, 180, 225, 270, 315]) => { let naj = -Infinity, k0 = 0; for (const k of katy) { e.kat = k; m.zmiana(); const o = ocena(); if (o > naj) { naj = o; k0 = k; } } e.kat = k0; m.zmiana(); };
  return { m, na, naOsi, spnij, sciana, strona, ustaw };
}

const MODELE = {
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
  silnik: ['Silnik dwutłokowy', ({ m, na, naOsi, spnij }) => {
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 8, sz: 4, wys: 2 });
    const os = na('os', h, 'bok:1', { dlugosc: 12 });
    for (const st of [1, -1]) {
      const cyl = na('cylinder', h, st === 1 ? 'bok:0' : 'bok:2', { skok: 3 }, { strona: st }), tl = na('tlok', cyl, 'tor');
      const kr = naOsi('korba', os, 9 * st, { rodzaj: 'otwor', dl: 2 }, { obrot: st === 1 ? 0 : 2 });
      // korbowód po stronie kadłuba: ta strona czopa, która leży bliżej środka
      const mj = m.miejsca('belka', null, { dl: 3 }).filter(x => x.el === kr && x.z.id === 'czop').sort((a, b) => Math.abs(m.wSwiecie(kr, a.z, a.strona).p[1]) - Math.abs(m.wSwiecie(kr, b.z, b.strona).p[1]))[0];
      const rod = m.dodaj('belka', mj, { dl: 3 });
      spnij(rod, 'otw:2', tl, 'sworzen');
    }
    naOsi('zebatka', os, 11, { zeby: 40 });
    naOsi('korba', os, -11, { rodzaj: 'raczka', dl: 2 });
    na('antena', h, 'gora:5:1', { wys: 3, czubek: 'kulka' });
  }],
  przekladnia: ['Przekładnia', ({ m, na, naOsi }) => {
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 14, sz: 4, wys: 3 });
    const o1 = na('os', h, 'bok:8', { dlugosc: 10 }), o2 = na('os', h, 'bok:10', { dlugosc: 10 }), o3 = na('os', h, 'bok:13', { dlugosc: 10 });
    naOsi('korba', o1, -6, { rodzaj: 'raczka', dl: 2 });
    naOsi('zebatka', o1, 5, { zeby: 8 }); naOsi('zebatka', o2, 5, { zeby: 24 });
    naOsi('zebatka', o2, 8, { zeby: 8 }); naOsi('zebatka', o3, 8, { zeby: 40 });
    naOsi('kolo', o3, -7, { srednica: 48, szer: 2, opona: 'gladka', felga: 'dziurki' });
    na('wiezyczka', h, 'gora:2:1', { srednica: 3, lufy: 'jedna', dl: 3 });
  }],
  machacz: ['Robot machający', ({ m, na, naOsi, spnij }) => {
    const h = na('kadlub', null, null, { ksztalt: 'skrzynia', dl: 10, sz: 4, wys: 4 });
    const os = na('os', h, 'bok:2', { dlugosc: 10 });
    for (const st of [1, -1]) {
      const kr = naOsi('belka-z-osia', os, 5 * st, { dl: 2 }, { obrot: st === 1 ? 0 : 2 });
      const reka = na('belka', h, 'bok:8', { dl: 9 }, { strona: st, luz: true });
      // ręka startuje uniesiona: pętla domknie się obok tego ustawienia
      { let naj = -Infinity, k0 = 0; for (const k of [0, 90, 180, 270]) { reka.kat = k; m.zmiana(); const z = m.wSwiecie(reka, m.zaczep(reka, 'otw:8'), 1).p[2]; if (z > naj) { naj = z; k0 = k; } } reka.kat = k0; m.zmiana(); }
      const mj = m.miejsca('belka', null, { dl: 7 }).filter(x => x.el === kr && x.z.id === 'otw:1').sort((a, b) => Math.abs(m.wSwiecie(kr, b.z, b.strona).p[1]) - Math.abs(m.wSwiecie(kr, a.z, a.strona).p[1]))[0];
      const lacznik = m.dodaj('belka', mj, { dl: 7 });
      spnij(lacznik, 'otw:6', reka, 'otw:3');
    }
    naOsi('korba', os, 9, { rodzaj: 'raczka', dl: 2 });
    na('kabina', h, 'gora:3:1', { ksztalt: 'kopula', rozmiar: 2, wys: 2 });
    na('antena', h, 'gora:7:0', { wys: 3, czubek: 'kulka' }, { lustro: true });
  }],
  koparka: ['Koparka', ({ m, na }) => {
    const h = na('podwozie', null, null, { dl: 12, sz: 9 });
    for (const z of ['bok:2', 'bok:9']) na('kolo', h, z, { srednica: 48, szer: 2, opona: 'traktorowa', felga: 'szprychy' });
    const ob = na('obrotnica', h, 'gora:6:4', { rozmiar: 'duza' });
    const blok = na('kadlub', ob, 'gora:2:3', { ksztalt: 'skrzynia', dl: 4, sz: 3, wys: 2 });
    na('komin', blok, 'gora:0:0');
    const ram = na('ramie', blok, 'bok:3', { dl: 10, ksztalt: 'zwezany' }, { strona: 1, luz: true });
    // ramię uniesione i wysunięte od obrotnicy, łyżka zwieszona
    const koniec = e => m.wSwiecie(e, m.zaczep(e, 'otw:9'), 1).p, ustaw = (e, katy, ocena) => { let naj = -Infinity, k0 = 0; for (const k of katy) { e.kat = k; m.zmiana(); const o = ocena(); if (o > naj) { naj = o; k0 = k; } } e.kat = k0; m.zmiana(); };
    ustaw(ram, [30, 150, 210, 330], () => { const p = koniec(ram); return p[2] > 100 ? Math.hypot(p[0], p[1]) : -1; });
    const mj = m.miejsca('lyzka').filter(x => x.el === ram && x.z.id === 'otw:9')[0]; if (!mj) throw new Error('brak miejsca na łyżkę');
    const ly = m.dodaj('lyzka', mj, { szer: 3, dl: 3 });
    ustaw(ly, [0, 90, 180, 270], () => -(m.pudlo(ly).min[2] + m.pudlo(ly).max[2]));
  }],
  // --- maszyny z samych klocków Technic ---
  wieza: ['Wieża przełożeń 1:625', ({ m, na, naOsi, sciana }) => {
    const s = na('silnik', null, null, { rozmiar: 'sredni' });
    const o1 = na('os', s, 'wyjscie', { dlugosc: 8 });
    // dwie belki-ściany na osi silnika, stojące pionowo; między nimi i po bokach cztery stopnie 8 → 40
    const A = sciana('belka', o1, -2, 'otw:1', { dl: 15 }, 90), B = sciana('belka', o1, 4, 'otw:1', { dl: 15 }, 90);
    const osie = [o1, ...[4, 7, 10].map(i => na('os', A, 'otw:' + i, { dlugosc: 8 })), na('os', A, 'otw:13', { dlugosc: 10 })];
    const k = (os, p) => (os === o1 ? p - 2 : p);   // miejsca liczone od ściany A
    const plaszczyzny = [2, -2, 4, 2];
    plaszczyzny.forEach((p, i) => { naOsi('zebatka', osie[i], k(osie[i], p), { zeby: 8 }); naOsi('zebatka', osie[i + 1], k(osie[i + 1], p), { zeby: 40 }); });
    naOsi('belka-z-osia', osie[4], 8, { dl: 3 });   // wskazówka: jeden obrót na 625 obrotów silnika
  }],
  czworonog: ['Czworonóg', ({ m, na, naOsi, spnij, sciana, strona, ustaw }) => {
    const A = na('belka', null, null, { dl: 15 });
    // pięć osi co trzy otwory: nogi na pierwszej i ostatniej, między nimi trzy zębatki pośrednie
    const otwory = [1, 4, 7, 10, 13], osie = otwory.map(i => na('os', A, 'otw:' + i, { dlugosc: i === 7 ? 12 : 10 }));
    const B = sciana('belka', osie[0], 4, 'otw:1', { dl: 15 });
    osie.forEach(o => naOsi('zebatka', o, 2, { zeby: 24 }));   // rząd zębatek między ścianami
    [0, 4].forEach((nr, ktora) => {
      const o = osie[nr], wah = otwory[nr] + (nr === 4 ? -4 : 4);   // wahacz cztery otwory od osi (przy ostatniej — do środka): mija korbę
      for (const [sc, kk, znak] of [[A, -2, -1], [B, 6, 1]]) {
        const kr = naOsi('belka-z-osia', o, kk, { dl: 2 }, { obrot: (znak === 1 ? 2 : 0) + (ktora === 1 ? 2 : 0) });   // nogi po przekątnej idą razem
        // najpierw wahacz (zanim noga zasłoni otwór ściany), potem noga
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
    naOsi('korba', osie[2], 11, { rodzaj: 'raczka', dl: 2 });
  }],
  pelzak: ['Pełzak', ({ m, na, naOsi }) => {
    const r = na('rama', null, null, { rozmiar: 'r5x11' });
    const osie = [1, 5, 9].map(i => na('os', r, 'bok:' + i + ':0', { dlugosc: 8 }));
    naOsi('zebatka', osie[1], 2, { zeby: 24 });   // koło pośrednie: przednie i tylne łapy kręcą się w tę samą stronę
    for (const o of [osie[0], osie[2]]) for (const kk of [2, -2]) {
      const z = naOsi('zebatka', o, kk, { zeby: 40 });
      // wygięta belka przypięta dwoma kołkami do otworów zębatki, po zewnętrznej stronie
      const mj = m.miejsca('belka-katowa', null, { rozmiar: 'r4_4' }).filter(x => x.el === z && x.z.id === 'otw:0' && x.strona).sort((a, b) => (m.wSwiecie(z, b.z, b.strona).p[1] - m.wSwiecie(z, a.z, a.strona).p[1]) * kk)[0];
      if (!mj) throw new Error('brak otworu w zębatce 40');
      const lapa = m.dodaj('belka-katowa', mj, { rozmiar: 'r4_4' });
      m.zmienOtwor(lapa, 1);
      for (let i = 0; i < 4 && m.elementy.filter(e => e.nalezy === lapa.id).length < 2; i++) m.obroc(lapa);
      if (m.elementy.filter(e => e.nalezy === lapa.id).length < 2) throw new Error('łapa pełzaka trzyma się na jednym kołku');
      if (kk < 0) { m.obroc(z); m.obroc(z); }   // łapy lewe i prawe naprzemiennie
    }
    naOsi('korba', osie[1], -5, { rodzaj: 'raczka', dl: 2 });
  }],
};

const spis = []; let zle = 0;
for (const [id, [nazwa, f]] of Object.entries(MODELE)) {
  const b = budowa();
  try { f(b); } catch (e) { console.log(`${nazwa}: ${e.message}`); zle++; continue; }
  const mech = new Mechanika(b.m); mech.przelicz();   // zęby w luki, pętle domknięte — tak model się zapisuje
  if (mech.konflikty.length) { console.log(`${nazwa}: mechanizm ma konflikty: ` + mech.konflikty.map(k => k.rodzaj).join(', ')); zle++; }
  if (process.env.SZCZEGOLY) for (const [i] of b.m.uwagi()) { const e = b.m.el(i), pu = b.m.pudlo(e); console.log('  ', i, e.typ, e.zaczepRodzica, 'rodzic', e.rodzic, pu && pu.min.map(Math.round).join(','), pu && pu.max.map(Math.round).join(',')); }
  const uw = [...b.m.uklad()].flatMap(([i, u]) => u.ostrzezenia.map(t => `${b.m.el(i).typ}: ${t}`)).concat([...b.m.uwagi()].flatMap(([i, t]) => t.map(x => `${b.m.el(i).typ}: ${x}`)));
  if (uw.length) { console.log(`${nazwa}:\n  ` + [...new Set(uw)].join('\n  ')); zle++; }
  writeFileSync(join(R, 'katalog', 'modele', id + '.klocki'), JSON.stringify(b.m.doPliku(), null, 1) + '\n');
  spis.push({ id, nazwa });
}
writeFileSync(join(R, 'katalog', 'modele', 'spis.json'), JSON.stringify(spis, null, 1) + '\n');
console.log(zle ? `Do poprawy: ${zle}.` : `W porządku: ${spis.length} modeli.`);
process.exitCode = zle ? 1 : 0;

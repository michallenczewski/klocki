// Gotowe modele (renderer/katalog/modele/): budowane tymi samymi krokami co w oknie, żeby po zmianie katalogu albo formatu
// dało się je odtworzyć. node scripts/gotowe-modele.mjs — zapisuje pliki i wypisuje ostrzeżenia (ma ich nie być).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../renderer/katalog.js';
import { Model } from '../renderer/model.js';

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
    return e;
  };
  return { m, na };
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
};

const spis = []; let zle = 0;
for (const [id, [nazwa, f]] of Object.entries(MODELE)) {
  const b = budowa();
  try { f(b); } catch (e) { console.log(`${nazwa}: ${e.message}`); zle++; continue; }
  const uw = [...b.m.uklad()].flatMap(([i, u]) => u.ostrzezenia.map(t => `${b.m.el(i).typ}: ${t}`)).concat([...b.m.uwagi()].flatMap(([i, t]) => t.map(x => `${b.m.el(i).typ}: ${x}`)));
  if (uw.length) { console.log(`${nazwa}:\n  ` + [...new Set(uw)].join('\n  ')); zle++; }
  writeFileSync(join(R, 'katalog', 'modele', id + '.klocki'), JSON.stringify(b.m.doPliku(), null, 1) + '\n');
  spis.push({ id, nazwa });
}
writeFileSync(join(R, 'katalog', 'modele', 'spis.json'), JSON.stringify(spis, null, 1) + '\n');
console.log(zle ? `Do poprawy: ${zle}.` : `W porządku: ${spis.length} modeli.`);
process.exitCode = zle ? 1 : 0;

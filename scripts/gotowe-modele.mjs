// Gotowe modele (renderer/katalog/modele/): budowane tymi samymi krokami co w oknie, żeby po zmianie katalogu albo formatu
// dało się je odtworzyć. node scripts/gotowe-modele.mjs — zapisuje pliki i wypisuje ostrzeżenia (ma ich nie być).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../renderer/katalog.js';
import { Model } from '../renderer/model.js';
import { Mechanika } from '../renderer/mechanika.js';
import { budowa, MODELE, RODZAJ, IKONY, ZASILANIE } from '../renderer/maszyny.js';

const R = fileURLToPath(new URL('../renderer/', import.meta.url));
const kat = await K.wczytajKatalog(async u => JSON.parse(readFileSync(join(R, u), 'utf8')));

const spis = []; let zle = 0;
for (const [id, [nazwa, f]] of Object.entries(MODELE)) {
  const b = budowa(kat);
  try { f(b); } catch (e) { console.log(`${nazwa}: ${e.message}`); zle++; continue; }
  const mech = new Mechanika(b.m); mech.przelicz();   // zęby w luki, pętle domknięte — tak model się zapisuje
  if (mech.konflikty.length) { console.log(`${nazwa}: mechanizm ma konflikty: ` + mech.konflikty.map(k => k.rodzaj).join(', ')); zle++; }
  if (process.env.SZCZEGOLY) for (const [i] of b.m.uwagi()) { const e = b.m.el(i), pu = b.m.pudlo(e); console.log('  ', i, e.typ, e.zaczepRodzica, 'rodzic', e.rodzic, pu && pu.min.map(Math.round).join(','), pu && pu.max.map(Math.round).join(',')); }
  const uw = [...b.m.uklad()].flatMap(([i, u]) => u.ostrzezenia.map(t => `${b.m.el(i).typ}: ${t}`)).concat([...b.m.uwagi()].flatMap(([i, t]) => t.map(x => `${b.m.el(i).typ}: ${x}`)));
  if (uw.length) { console.log(`${nazwa}:\n  ` + [...new Set(uw)].join('\n  ')); zle++; }
  writeFileSync(join(R, 'katalog', 'modele', id + '.klocki'), JSON.stringify(b.m.doPliku(), null, 1) + '\n');
  spis.push({ id, nazwa, rodzaj: RODZAJ[id] || 'pracuje', zasilanie: ZASILANIE[id] || 'korba', ikona: IKONY[id] || [] });
}
writeFileSync(join(R, 'katalog', 'modele', 'spis.json'), JSON.stringify(spis, null, 1) + '\n');
console.log(zle ? `Do poprawy: ${zle}.` : `W porządku: ${spis.length} modeli.`);
process.exitCode = zle ? 1 : 0;

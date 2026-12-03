// Sprawdza, czy każdy napis ma tłumaczenie w renderer/lang/en.js i czy w słowniku nie ma zbędnych wpisów.
// Napisy: _t('…') w kodzie, data-t i data-tip w HTML, _ile(…), ostrzeżenia modelu oraz nazwy z katalogu części.
// Z Majstra (MIT). Uruchomienie: node scripts/tlumaczenia.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const files = ['main.js', ...readdirSync(join(root, 'renderer')).filter(f => f.endsWith('.js') && f !== 'web-api.js').map(f => join('renderer', f))];
const used = new Set(), lit = /(['"])((?:\\.|(?!\1).)*)\1/g;
for (const f of files) {
  const t = readFileSync(join(root, f), 'utf8');
  for (const m of t.matchAll(/_t\(([^()]*)\)/g)) for (const l of m[1].matchAll(lit)) if (!/[=!]=\s*$/.test(m[1].slice(0, l.index))) used.add(l[2].replace(/\\(.)/g, '$1'));
  for (const m of t.matchAll(/_ile\([^,]+,([^)]*)\)/g)) for (const l of m[1].matchAll(lit)) used.add(l[2]);
  for (const m of t.matchAll(/ostrzezenia\.push\('([^']+)'\)/g)) used.add(m[1]);
  for (const m of t.matchAll(/dodaj\(\w+\.id, '([^']+)'\)/g)) used.add(m[1]);
  for (const m of t.matchAll(/nazwa: '([^']+)'/g)) used.add(m[1]);
}
for (const m of readFileSync(join(root, 'renderer/index.html'), 'utf8').matchAll(/data-(?:t|tip)="([^"]+)"/g)) used.add(m[1]);
const kat = join(root, 'renderer/katalog/czesci');
for (const k of JSON.parse(readFileSync(join(kat, 'spis.json'), 'utf8')).kategorie) used.add(k.nazwa);
for (const f of readdirSync(kat).filter(f => f !== 'spis.json')) {
  const c = JSON.parse(readFileSync(join(kat, f), 'utf8'));
  used.add(c.nazwa); for (const p of c.parametry) { used.add(p.nazwa); for (const o of p.opcje || []) used.add(o.nazwa); }
}
for (const g of JSON.parse(readFileSync(join(root, 'renderer/katalog/modele/spis.json'), 'utf8'))) used.add(g.nazwa);
const window = {}; new Function('window', readFileSync(join(root, 'renderer/lang/en.js'), 'utf8'))(window);
const dict = window.KLOCKI_EN || {};
const code = files.map(f => readFileSync(join(root, f), 'utf8')).join('\n'), asLiteral = k => ["'", '"'].some(q => code.includes(q + k + q) || code.includes(q + k.replace(/'/g, "\\'") + q));
const missing = [...used].filter(k => !(k in dict)), unused = Object.keys(dict).filter(k => !used.has(k) && !asLiteral(k));
if (missing.length) console.log('Brak tłumaczenia:\n  ' + missing.join('\n  '));
if (unused.length) console.log('Tłumaczenia, których nigdzie nie ma:\n  ' + unused.join('\n  '));
if (!missing.length && !unused.length) console.log(`W porządku: ${used.size} napisów.`);
process.exitCode = missing.length ? 1 : 0;

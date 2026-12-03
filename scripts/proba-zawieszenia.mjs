// Próba zawieszenia (node scripts/proba-zawieszenia.mjs): belka z kołami z przodu i wahaczem ze sprężyną z tyłu; wypisuje ugięcie na płaskim i na torze „Na boki”.
// próba zawieszenia: belka-rama, z przodu sztywna oś z kołami, z tyłu wahacz na jednym kołku z kołami na końcu
import { readFileSync } from 'node:fs'; import { join } from 'node:path';
const R = new URL('../renderer/', import.meta.url).pathname;
const K = await import(R + 'katalog.js'), { Model } = await import(R + 'model.js'), { Mechanika } = await import(R + 'mechanika.js'), { Jazda } = await import(R + 'jazda.js');
const kat = await K.wczytajKatalog(async u => JSON.parse(readFileSync(join(R, u), 'utf8')));
const m = new Model(kat); const b = m.dodaj('belka', null, { dl: 15 });
const kp = m.dodaj('kolo-lego', m.miejsca('kolo-lego', null, { srednica: 43 }).find(x => x.el === b && x.z.id === 'otw:1'), { srednica: 43 });
const mw = m.miejsca('wahacz', null, { dl: 5 }).filter(x => x.el === b && /otw:1[0-4]/.test(x.z.id)); console.log('miejsca wahacza', mw.map(x => x.z.id + ' ' + (x.strona || '')).join(', '));
const w = m.dodaj('wahacz', mw.find(x => x.z.id === 'otw:12') || mw[0], { dl: 5 }); m.ustawLuz && m.ustawLuz(w, true);
const kt = m.miejsca('kolo-lego', null, { srednica: 43 }).filter(x => x.el === w); console.log('koła na wahaczu', kt.map(x => x.z.id).join(','));
if (kt.length) m.dodaj('kolo-lego', kt[kt.length - 1], { srednica: 43 });
const me = new Mechanika(m); me.przelicz(); console.log('uwagi', [...m.uwagi()].map(([i, t]) => m.el(i).typ + ':' + t[0]).slice(0, 4), 'wirniki', [...me.wirniki.values()].map(x => x.el.typ + (x.luzny ? '(luz)' : '')).join(' '));
for (const tor of ['plasko', 'boki']) {
  const j = new Jazda(m, me, tor, null, 0); console.log(tor, 'wahacze', j.zaw.length, j.zaw.map(z => ({ pkt: z.pkt.length, k: Math.round(z.k), I: Math.round(z.I) })));
  j.jakoZabawka(200); let mx = 0; for (let i = 0; i < 90; i++) { if (i === 30) j.popchnij(); j.krok(1 / 30); for (const z of j.zaw) mx = Math.max(mx, Math.abs(z.th)); }
  console.log('  ugięcie max', (mx * 57.3).toFixed(1) + '°', 'teraz', j.zaw.map(z => (z.th * 57.3).toFixed(1)).join(','), 'x', Math.round(j.s.x), 'roll', (j.s.roll * 57.3).toFixed(1), 'stan', j.stan);
}

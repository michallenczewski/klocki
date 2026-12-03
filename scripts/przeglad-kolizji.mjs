// Przegląd kolizji na prawdziwych bryłach (Manifold): każda para części, które nie są ze sobą bezpośrednio połączone,
// w wielu ustawieniach napędu. Wolniejszy i dokładniejszy niż ostrzeżenia programu — służy do sprawdzania gotowych
// i losowanych maszyn.  node scripts/przeglad-kolizji.mjs [ile losowań]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../renderer/katalog.js';
import { Model } from '../renderer/model.js';
import { Mechanika } from '../renderer/mechanika.js';
import { losuj, jedzie } from '../renderer/losuj.js';
import { zbuduj, manifold } from '../renderer/bryly.js';

const R = fileURLToPath(new URL('../renderer/', import.meta.url));
const kat = await K.wczytajKatalog(async u => JSON.parse(readFileSync(join(R, u), 'utf8')));
const W = await manifold(), { Manifold, Mesh } = W;
const PROG = 12 / 0.064;   // 12 mm³ wspólnej objętości (w jednostkach LDraw³) to już kolizja, mniej to styk
const pamiec = new Map();
function bryla(m, e) {
  const c = m.czesc(e), par = m.parametry(e), k = e.typ + JSON.stringify(par);
  if (!pamiec.has(k)) {
    let s;
    if (e.typ === 'os') s = Manifold.cylinder(par.dlugosc * 20, 5.6, 5.6, 16, true).rotate([90, 0, 0]);   // oś jako walec wzdłuż Y
    else if (c.lacznik) s = null;
    else { const r = zbuduj(W, K.bryla(kat, c, par), K.zaczepy(kat, c, par), K.goraDruku(c)); s = new Manifold(new Mesh({ numProp: 3, vertProperties: r.calosc.v, triVerts: r.calosc.t })); }
    pamiec.set(k, s);
  }
  return pamiec.get(k);
}
function kolizje(m, mech) {
  const u = m.uklad(), el = m.elementy.filter(e => bryla(m, e)), out = [];
  const sw = el.map(e => { const s = bryla(m, e).transform(u.get(e.id).m), b = s.boundingBox(); return { e, s, b }; });
  const zazebione = new Set(mech.zazebienia.flatMap(z => [z.A.id + '|' + z.B.id, z.B.id + '|' + z.A.id]));
  const spiete = new Set(m.spiecia.flatMap(s => [s.a + '|' + s.b, s.b + '|' + s.a]));
  for (let i = 0; i < sw.length; i++) for (let j = i + 1; j < sw.length; j++) {
    const A = sw[i], B = sw[j], a = A.e, b = B.e;
    if (a.rodzic === b.id || b.rodzic === a.id || zazebione.has(a.id + '|' + b.id)) continue;
    if (a.typ === 'os' && b.typ === 'os') continue;
    if ([0, 1, 2].some(k => A.b.min[k] > B.b.max[k] - 0.5 || B.b.min[k] > A.b.max[k] - 0.5)) continue;
    const w = A.s.intersect(B.s), v = w.volume(); w.delete();
    if (v > PROG) out.push({ a, b, mm3: Math.round(v * 0.064), spiete: spiete.has(a.id + '|' + b.id) });
  }
  for (const x of sw) x.s.delete();
  return out;
}
function przeglad(nazwa, dane, poz = 12, cicho = false) {
  const m = new Model(kat); m.zPliku(dane); const mech = new Mechanika(m); mech.przelicz();
  // każdy niezależny zespół ruchomy (napęd, koła, śmigło, wieżyczka, luźna belka…) kręcimy osobno przez pełny obrót
  const zespoly = new Map(); for (const w of mech.wirniki.values()) if (!zespoly.has(w.zespol) && !mech.zablokowana(w) && !mech.zaSlimakiem(w)) zespoly.set(w.zespol, w);
  const widziane = new Map(), notuj = () => { for (const k of kolizje(m, mech)) { const kl = k.a.typ + '#' + k.a.id + ' × ' + k.b.typ + '#' + k.b.id; const s = widziane.get(kl) || { ile: 0, max: 0, program: false }; s.ile++; s.max = Math.max(s.max, k.mm3); s.program = s.program || (m.uwagi().has(k.a.id) && m.uwagi().has(k.b.id)); widziane.set(kl, s); } };
  notuj();
  for (const w of zespoly.values()) { const krok = w.rodzaj === 'przesuw' ? 6 : 360 / poz; for (let p = 0; p < poz; p++) { if (!mech.krec(w, krok)) break; notuj(); } }
  if (widziane.size && !cicho) console.log(nazwa + ':\n  ' + [...widziane].map(([k, s]) => k + ' — ' + s.max + ' mm³ w ' + s.ile + ' ustawieniach' + (s.program ? '' : '  [program NIE ostrzega]')).join('\n  '));
  return widziane.size;
}
// próba kontrolna: koło wsunięte w kadłub i oś przebijająca belkę muszą wyjść jako kolizje — inaczej przegląd nic nie mówi
{ const m = new Model(kat), h = m.dodaj('kadlub'), k = m.dodaj('kolo', m.miejsca('kolo')[0]); k.zaczepRodzica = 'poz:3'; m.zmiana();
  const b = m.dodaj('belka', m.miejsca('belka').find(x => x.z.id === 'bok:2' && x.strona === 1), { dl: 5 }); m.ustawLuz(b, true); b.kat = 0; m.zmiana();
  const mech = new Mechanika(m); mech.przelicz(); const kk = kolizje(m, mech);
  if (!kk.some(x => [x.a.typ, x.b.typ].sort().join() === 'kadlub,kolo')) { console.log('PRÓBA KONTROLNA NIE DZIAŁA: nie widzę koła w kadłubie', kk.map(x => x.a.typ + '×' + x.b.typ + ' ' + x.mm3)); process.exit(2); }
  console.log('próba kontrolna: ' + kk.map(x => x.a.typ + ' × ' + x.b.typ + ' ' + x.mm3 + ' mm³').join(', ')); }
let zle = 0, razem = 0;
for (const g of kat.modele) { razem++; if (przeglad('gotowy „' + g.nazwa + '”', JSON.parse(readFileSync(join(R, 'katalog/modele/' + g.id + '.klocki'), 'utf8')))) zle++; }
// Biblioteka losowanych maszyn (renderer/katalog/losowe.json): „Losuj” w programie bierze maszynę stąd.
//   node scripts/przeglad-kolizji.mjs --biblioteka 120
// Generator (losuj.js) proponuje maszyny, a do biblioteki trafiają tylko te, które przeszły dokładny przegląd kolizji
// (każdy ruchomy zespół przez pełny obrót) i próbę jazdy; bez powtórek.
const rodzajMaszyny = m => { const typy = new Set(m.elementy.map(e => e.typ)); return typy.has('rama') && typy.has('belka-katowa') ? 'pełzak' : typy.has('rama') ? 'wózek' : typy.has('kadlub') ? 'pojazd drukowany' + (typy.has('silnik') ? ' z silnikiem' : m.spiecia.length || typy.has('zebatka') ? ' z mechanizmem' : '') : m.spiecia.length >= 6 ? 'sześcionóg' : m.spiecia.length ? 'czworonóg' : 'pojazd na szprychach'; };
const bib = process.argv.indexOf('--biblioteka');
if (bib > 0) {
  const ile = +process.argv[bib + 1] || 120, wybrane = [], byly = new Set(), rodzaje = {}; let odrzucone = 0, powtorki = 0;
  for (let z = 1; wybrane.length < ile && z < ile * 12; z++) {
    const dane = losuj(kat, z), kl = JSON.stringify(dane.elementy.map(e => [e.typ, e.parametry, e.zaczepRodzica]));
    if (byly.has(kl)) { powtorki++; continue; } byly.add(kl);
    const m = new Model(kat); m.zPliku(dane);
    if (przeglad('', dane, 12, true) || !jedzie(m)) { odrzucone++; continue; }
    const r = rodzajMaszyny(m); if ((rodzaje[r] || 0) >= Math.ceil(ile / 4)) continue;   // żaden rodzaj nie zajmuje więcej niż ćwierć biblioteki
    rodzaje[r] = (rodzaje[r] || 0) + 1; wybrane.push(dane);
  }
  writeFileSync(join(R, 'katalog', 'losowe.json'), JSON.stringify(wybrane) + '\n');
  console.log('Biblioteka: ' + wybrane.length + ' maszyn (' + Object.entries(rodzaje).map(([k, v]) => k + ' ' + v).join(', ') + '); odrzucone po przeglądzie: ' + odrzucone + ', powtórki: ' + powtorki);
  process.exit(wybrane.length >= Math.min(ile, 60) ? 0 : 1);
}
// zwykły przegląd: gotowe maszyny i cała biblioteka losowych — wszystko musi być bez kolizji i jeździć
let stoi = 0; const rodzaje = {};
let biblioteka = []; try { biblioteka = JSON.parse(readFileSync(join(R, 'katalog/losowe.json'), 'utf8')); } catch (e) {}
biblioteka.forEach((dane, i) => {
  razem++; if (przeglad('biblioteka ' + i, dane, 12)) zle++;
  const m = new Model(kat); m.zPliku(dane); const r = rodzajMaszyny(m); rodzaje[r] = (rodzaje[r] || 0) + 1;
  if (!jedzie(m)) { stoi++; console.log('biblioteka ' + i + ' (' + r + '): NIE JEDZIE'); }
});
console.log('Biblioteka losowych: ' + biblioteka.length + ' maszyn (' + Object.entries(rodzaje).map(([k, v]) => k + ' ' + v).join(', ') + '); nie jedzie: ' + stoi);
zle += stoi;
console.log(zle ? `Z kolizjami: ${zle} z ${razem}.` : `Bez kolizji: ${razem} maszyn.`);
process.exitCode = zle ? 1 : 0;

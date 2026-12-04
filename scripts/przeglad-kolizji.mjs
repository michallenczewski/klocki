// Przegląd kolizji na prawdziwych bryłach (Manifold): każda para części, które nie są ze sobą bezpośrednio połączone,
// w wielu ustawieniach napędu. Wolniejszy i dokładniejszy niż ostrzeżenia programu — służy do sprawdzania gotowych
// i losowanych maszyn.  node scripts/przeglad-kolizji.mjs [ile losowań]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../renderer/katalog.js';
import { Model } from '../renderer/model.js';
import { Mechanika } from '../renderer/mechanika.js';
import { losuj, jedzie, los, sprawna, silnikBezRoboty } from '../renderer/losuj.js';
import { budowa, MODELE, RODZAJ, ZASILANIE } from '../renderer/maszyny.js';
import { zbuduj, manifold, przeciecie, osSiatka } from '../renderer/bryly.js';
import { dokladneMiejsca } from '../renderer/dokladnie.js';

const R = fileURLToPath(new URL('../renderer/', import.meta.url));
const kat = await K.wczytajKatalog(async u => JSON.parse(readFileSync(join(R, u), 'utf8')));
const W = await manifold(), { Manifold, Mesh } = W;
const PROG = 12 / 0.064;   // 12 mm³ wspólnej objętości (w jednostkach LDraw³) to już kolizja, mniej to styk
const pamiec = new Map();
function bryla(m, e) {
  const c = m.czesc(e), par = m.parametry(e), k = e.typ + JSON.stringify(par);
  if (!pamiec.has(k)) {
    let s;
    // oś z prawdziwym przekrojem krzyża (4,8 × 1,8 mm) wzdłuż Y — walec dawał fałszywe kolizje w otworach krzyżowych
    if (e.typ === 'os') { const A = 6, T = 2.25, L = par.dlugosc * 20; s = Manifold.extrude([[[-A, -T], [-T, -T], [-T, -A], [T, -A], [T, -T], [A, -T], [A, T], [T, T], [T, A], [-T, A], [-T, T], [-A, T]]], L).translate([0, 0, -L / 2]).rotate([90, 0, 0]); }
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
    // rodzic z dzieckiem też: przypięte części stykają się ścianami (zero wspólnej objętości), a wchodzić w siebie nie mogą
    // (zgłoszenie 3.12.2026: belka nożyc podnośnika przechodziła przez krzywkę, do której była przypięta)
    // zazębione też liczymy: dobre zazębienie to najwyżej kilka mm³ (próg 12 mm³), wejście korpusem — setki
    if (a.typ === 'os' && b.typ === 'os') continue;
    if ((m.czesc(a).silnik && m.osSilnika(a) === b) || (m.czesc(b).silnik && m.osSilnika(b) === a)) continue;   // oś w wyjściu silnika
    if ((a.typ === 'tloczysko' && b.id === a.rodzic) || (b.typ === 'tloczysko' && a.id === b.rodzic)) continue;   // tłoczysko wsuwa się w swój cylinder (amortyzator, siłownik)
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
  // wahacz ze sprężyną (zawieszenie) wychyla się tylko o kilkanaście stopni — sprawdzamy ±23°, nie pełny obrót
  for (const w0 of zespoly.values()) for (const w of mech.sprezynowy(w0) ? mech.zespol(w0).filter(x => x.rodzaj === 'obrot') : []) { mech.krec(w, -23); notuj(); for (let p = 0; p < 10; p++) { if (!mech.krec(w, 4.6)) break; notuj(); } mech.krec(w, -23); }
  for (const w0 of zespoly.values()) { const w = mech.sprezynowy(w0) ? mech.zespol(w0).find(x => x.czlonkowie.some(id => m.el(id).typ === 'korba') || (m.el(x.el.rodzic) && m.czesc(m.el(x.el.rodzic)).silnik)) : w0; if (!w) continue; const krok = w.rodzaj === 'przesuw' ? 6 : 360 / poz; for (let p = 0; p < poz; p++) { if (!mech.krec(w, krok)) break; notuj(); } }
  if (widziane.size && !cicho) console.log(nazwa + ':\n  ' + [...widziane].map(([k, s]) => k + ' — ' + s.max + ' mm³ w ' + s.ile + ' ustawieniach' + (s.program ? '' : '  [program NIE ostrzega]')).join('\n  '));
  return widziane.size;
}
// próba kontrolna: koło wsunięte w kadłub i oś przebijająca belkę muszą wyjść jako kolizje — inaczej przegląd nic nie mówi
{ const m = new Model(kat), h = m.dodaj('kadlub'), k = m.dodaj('kolo', m.miejsca('kolo')[0]); k.zaczepRodzica = 'poz:3'; m.zmiana();
  const b = m.dodaj('belka', m.miejsca('belka').find(x => x.z.id === 'bok:2' && x.strona === 1), { dl: 5 }); m.ustawLuz(b, true); b.kat = 0; m.zmiana();
  const mech = new Mechanika(m); mech.przelicz(); const kk = kolizje(m, mech);
  if (!kk.some(x => [x.a.typ, x.b.typ].sort().join() === 'kadlub,kolo')) { console.log('PRÓBA KONTROLNA NIE DZIAŁA: nie widzę koła w kadłubie', kk.map(x => x.a.typ + '×' + x.b.typ + ' ' + x.mm3)); process.exit(2); }
  console.log('próba kontrolna: ' + kk.map(x => x.a.typ + ' × ' + x.b.typ + ' ' + x.mm3 + ' mm³').join(', ')); }
// Dodawanie części jak w oknie:  node scripts/przeglad-kolizji.mjs --dodawanie [typ…]
// Na każdej gotowej maszynie (i kilku z biblioteki) bierze każdą część z półki (z ustawieniami domyślnymi), wybiera miejsca
// tak jak okno (miejsca + bezKolizji) i w każdym z nich stawia część na kopii modelu, a potem sprawdza kolizje nowej
// części (z jej kołkami i osiami) na prawdziwych bryłach. Każda znaleziona kolizja to miejsce, które okno pokazuje,
// a nie powinno.
const pamN = new Map(), brylaN = async (m, e) => { const par = m.parametry(e), k = e.typ + JSON.stringify(par); if (!pamN.has(k)) { const c = m.czesc(e); pamN.set(k, e.typ === 'os' ? osSiatka(W, par.dlugosc).calosc : zbuduj(W, K.bryla(kat, c, par), K.zaczepy(kat, c, par), c.pochodzenie === 'lego' ? null : K.goraDruku(c)).calosc); } return pamN.get(k); };
const dod = process.argv.indexOf('--dodawanie');
if (dod > 0) {
  const tylko = process.argv.slice(dod + 1).filter(x => !x.startsWith('--')), spisP = JSON.parse(readFileSync(join(R, 'katalog/czesci/spis.json'), 'utf8'));
  const typy = tylko.length ? tylko : (spisP.kategorie || spisP).flatMap(k => k.czesci).filter(t => t !== 'os' && kat.czesci[t] && !kat.czesci[t].parami);
  const bib = JSON.parse(readFileSync(join(R, 'katalog/losowe.json'), 'utf8')), modele = [...kat.modele.map(g => [g.id, JSON.parse(readFileSync(join(R, 'katalog/modele/' + g.id + '.klocki'), 'utf8'))]), ...[0, 7, 15, 22, 30].filter(i => bib[i]).map(i => ['biblioteka ' + i, bib[i]])];
  let miejsc = 0, zle = 0; const wyniki = new Map();
  for (const [nazwa, dane] of modele) for (const typ of typy) {
    const m = new Model(kat); m.zPliku(dane); new Mechanika(m).przelicz(); const c = kat.czesci[typ];
    let lista = m.miejsca(typ); if (c.silnik) lista = lista.filter(x => x.strona);
    lista = m.bezKolizji(lista, mj => m.dodaj(typ, mj));
    // tak jak okno: po szybkim sprawdzeniu dokładne, na prawdziwych bryłach (renderer/dokladnie.js)
    lista = await dokladneMiejsca(m, typ, undefined, lista, { bryla: brylaN, przetnij: async (a, b) => przeciecie(W, a, b) });
    for (const mj of lista) {
      miejsc++; const m2 = new Model(kat); m2.zPliku(dane); const mj2 = { ...mj, el: m2.el(mj.el.id) }, byly = new Set(m2.elementy.map(e => e.id));
      let e; try { e = m2.dodaj(typ, mj2); } catch (err) { continue; }
      const nowe = new Set(m2.elementy.filter(x => !byly.has(x.id)).map(x => x.id)), mech = new Mechanika(m2); mech.przelicz();
      const kk = kolizje(m2, mech).filter(k => (nowe.has(k.a.id) || nowe.has(k.b.id)) && !(nowe.has(k.a.id) && nowe.has(k.b.id)));
      if (kk.length) { zle++; const kl = typ; if (!wyniki.has(kl)) wyniki.set(kl, []); wyniki.get(kl).push(nazwa + ' @' + mj.el.typ + ':' + mj.z.id + (mj.strona ? '/' + mj.strona : '') + ' — ' + kk.map(k => k.a.typ + '×' + k.b.typ + ' ' + k.mm3 + ' mm³').join(', ')); }
    }
  }
  for (const [typ, l] of wyniki) console.log(typ + ': ' + l.length + ' złych miejsc\n  ' + l.slice(0, 6).join('\n  '));
  console.log(`Miejsc sprawdzonych: ${miejsc}, z kolizją: ${zle}.`);
  process.exit(zle ? 1 : 0);
}
// Próba jednej maszyny (dla pomocników budujących nowe maszyny):  node scripts/przeglad-kolizji.mjs --maszyna <id> [ile odmian]
// Buduje maszynę bez losowania i w wielu losowanych odmianach, każdą z silnikiem i z napędem ręcznym, i sprawdza:
// czy się buduje, ostrzeżenia i kolizje programu, kolizje na prawdziwych bryłach w całym ruchu, czy silnik coś napędza,
// czy napęd porusza wszystkie ruchome części, czy zamiana napędu działa, czy jeżdżąca jedzie, ile jest różnych odmian.
const proba = process.argv.indexOf('--maszyna');
if (proba > 0) {
  const id = process.argv[proba + 1], ile = +process.argv[proba + 2] || 12; if (!MODELE[id]) { console.log('nie ma maszyny ' + id); process.exit(2); }
  const rodzaj = RODZAJ[id] || 'pracuje', bledy = [], odmiany = new Set(); let zbudowane = 0;
  const blad = (z, t) => bledy.push((z == null ? 'bez losowania' : 'odmiana ' + z) + ': ' + t);
  // baza „na baterię”: tylko odmiana z silnikiem i pojemnikiem; baza „na korbę”: tylko ręczna (Michał, 3.12.2026)
  const zBateria = ZASILANIE[id] === 'bateria';
  for (let z = -1; z < ile; z++) for (const silnik of zBateria ? [true] : [false]) {
    let m; try { const b = budowa(kat, z < 0 ? null : los(z * 7919 + 17), { silnik }); b.m.scisle = true; MODELE[id][1](b); m = b.m; new Mechanika(m).przelicz(); }
    catch (e) { blad(z < 0 ? null : z, (silnik ? 'z silnikiem' : 'ręcznie') + ' — nie buduje się: ' + e.message); continue; }
    zbudowane++; const nz = z < 0 ? null : z, jak = silnik ? 'z silnikiem' : 'ręcznie', dane = m.doPliku();
    odmiany.add(JSON.stringify(dane.elementy.map(e => [e.typ, e.parametry])));
    const mech = new Mechanika(m); mech.przelicz();
    const uw = [...m.uklad()].flatMap(([i, u]) => u.ostrzezenia.map(t => m.el(i).typ + ': ' + t)).concat([...m.uwagi()].flatMap(([i, t]) => t.map(x => m.el(i).typ + '#' + i + ': ' + x)));
    if (uw.length) blad(nz, jak + ' — ostrzeżenia programu: ' + [...new Set(uw)].slice(0, 6).join('; '));
    if (mech.konflikty.length) blad(nz, jak + ' — konflikty mechanizmu: ' + mech.konflikty.map(k => k.rodzaj).join(', '));
    if (!sprawna(m)) blad(nz, jak + ' — napęd zacina się albo coś w coś wchodzi w ruchu (sprawna = false)');
    const ma = m.elementy.some(e => m.czesc(e).silnik);
    if (silnik && !ma && m.naped) blad(nz, 'odmiana z silnikiem nie ma silnika');
    if (ma && silnikBezRoboty(m, mech)) blad(nz, jak + ' — silnik niczego nie napędza (albo w maszynie z kołami nie kręci kołami)');
    if (zBateria && !ma) blad(nz, 'maszyna na baterię nie ma silnika');
    if (zBateria && !m.zasilany()) blad(nz, 'maszyna na baterię nie ma pojemnika na baterie (bateria-aaa)');
    if (!zBateria && ma) blad(nz, 'maszyna na korbę ma silnik');
    // napęd porusza wszystkie ruchome części (poza swobodnymi: luźne belki, koła toczące się same)
    const nap = m.elementy.filter(e => m.czesc(e).silnik).map(e => m.osSilnika(e)).filter(Boolean).map(o => mech.wirniki.get(o.id)).filter(Boolean)[0]
      || [...mech.wirniki.values()].find(w => w.czlonkowie.some(i => ['korba', 'pokretlo'].includes(m.el(i).typ)));
    if (!nap) blad(nz, jak + ' — nie widzę osi napędowej (silnik albo korba / pokrętło)');
    else { const obce = [...mech.wirniki.values()].filter(w => w.grupa !== nap.grupa && w.zespol !== nap.zespol && !w.luzny && !w.czlonkowie.some(i => m.parami(m.el(i).typ))
      // drugi mechanizm ręczny (kierownica, korba skrzyni) w maszynie na baterię jest w porządku: tym kręci się ręką
      && !(zBateria && [...mech.wirniki.values()].some(x => (x.grupa === w.grupa || x.zespol === w.zespol) && x.czlonkowie.some(i => ['kierownica', 'korba', 'pokretlo'].includes(m.el(i).typ))))); if (obce.length) blad(nz, jak + ' — części ruchome, których napęd nie rusza: ' + obce.map(w => m.el(w.id).typ + '#' + w.id).join(', ')); }
    if (przeglad('', dane, 12, true)) { przeglad((nz == null ? 'bez losowania' : 'odmiana ' + nz) + ' ' + jak + ' — kolizje na bryłach', dane, 12); blad(nz, jak + ' — kolizje na prawdziwych bryłach (wyżej)'); }
    if (silnik && rodzaj !== 'pracuje' && !jedzie(m)) blad(nz, 'z silnikiem nie jedzie / nie idzie (próba: 4 s po płaskim, bez przewrotki)');
    // zamiana napędu w obie strony
    if (m.naped && z < 1) { const s0 = JSON.stringify(m.doPliku()); m.przelaczNaped(); new Mechanika(m).przelicz(); if (m.uwagi().size || !sprawna(m)) blad(nz, jak + ' — po zamianie napędu coś koliduje albo się zacina'); m.przelaczNaped(); new Mechanika(m).przelicz(); }
  }
  console.log(`${id} (${rodzaj}, ${zBateria ? 'na baterię' : 'na korbę'}): zbudowane ${zbudowane} z ${ile + 1}, różnych odmian ${odmiany.size}`);
  console.log(bledy.length ? 'BŁĘDY:\n  ' + bledy.join('\n  ') : 'W porządku.');
  process.exit(bledy.length ? 1 : 0);
}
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
  // --dopisz: jeżdżące z poprzedniej biblioteki zostają (są już po przeglądzie), od nowa powstają tylko maszyny Technic
  const dopisz = process.argv.includes('--dopisz');
  if (dopisz) for (const dane of JSON.parse(readFileSync(join(R, 'katalog', 'losowe.json'), 'utf8'))) { const m = new Model(kat); m.zPliku(dane); const r = rodzajMaszyny(m); if (!/^pojazd drukowany/.test(r)) continue; byly.add(JSON.stringify(dane.elementy.map(e => [e.typ, e.parametry, e.zaczepRodzica]))); rodzaje[r] = (rodzaje[r] || 0) + 1; wybrane.push(dane); }
  for (let z = 1; !dopisz && wybrane.length < ile && z < ile * 12; z++) {
    const dane = losuj(kat, z), kl = JSON.stringify(dane.elementy.map(e => [e.typ, e.parametry, e.zaczepRodzica]));
    if (byly.has(kl)) { powtorki++; continue; } byly.add(kl);
    const m = new Model(kat); m.zPliku(dane);
    if (przeglad('', dane, 12, true) || !jedzie(m)) { odrzucone++; continue; }
    const r = rodzajMaszyny(m); if ((rodzaje[r] || 0) >= Math.ceil(ile / 4)) continue;   // żaden rodzaj nie zajmuje więcej niż ćwierć biblioteki
    rodzaje[r] = (rodzaje[r] || 0) + 1; dane.rodzaj = 'jezdzi'; wybrane.push(dane);
  }
  // Maszyny z klocków Technic ze wszystkich grup (jeżdżą, chodzą, pracują w miejscu): każda w swoich losowanych
  // odmianach, a te, w których silnik da się zdjąć — także bez silnika (kręci się je ręką). Wszystkie po tym samym
  // dokładnym przeglądzie; jeżdżące muszą jeszcze przejechać próbę.
  // wszystkie maszyny z klocków Technic: te z plików (renderer/maszyny/) i te z maszyny.js bez drukowanego kadłuba
  const TECHNIC = Object.keys(MODELE).filter(id => !['lazik', 'latajacy-czolg', 'helikopter-potwor', 'rakieta-wyscigowa', 'lodz-pajak', 'koparka'].includes(id));
  const dodajM = (dane, rodzaj, opis, zasilanie = 'korba') => {
    const kl = JSON.stringify(dane.elementy.map(e => [e.typ, e.parametry, e.zaczepRodzica])); if (byly.has(kl)) return; byly.add(kl);
    const m = new Model(kat); m.scisle = true; m.zPliku(dane); const mech = new Mechanika(m); mech.przelicz();
    const zSilnikiem = m.elementy.some(e => m.czesc(e).silnik);
    if (silnikBezRoboty(m, mech) || !sprawna(m) || przeglad('', dane, 12, true) || (rodzaj !== 'pracuje' && zSilnikiem && !jedzie(m))) { odrzucone++; return; }
    // baza (Michał, 3.12.2026): na baterię — silnik i pojemnik; na korbę — bez silnika
    if (zasilanie === 'bateria' ? !(zSilnikiem && m.zasilany()) : zSilnikiem) { odrzucone++; return; }
    rodzaje[opis] = (rodzaje[opis] || 0) + 1; dane.rodzaj = rodzaj; if (zasilanie === 'bateria') dane.zasilanie = 'bateria'; wybrane.push(dane);
  };
  // każda maszyna w losowanych odmianach, połowa z silnikiem, połowa z napędem ręcznym (z zapisanym drugim napędem —
  // przełącznik „Silnik” w oknie je zamienia)
  for (const id of TECHNIC) for (let z = 1; z <= 16; z++) {
    let dane; const silnik = z % 2 === 1;
    try { const b = budowa(kat, los(z * 7919 + id.length), { silnik }); b.m.scisle = true; MODELE[id][1](b); new Mechanika(b.m).przelicz(); dane = b.m.doPliku(); } catch (e) { continue; }
    dodajM(dane, RODZAJ[id] || 'pracuje', id + (ZASILANIE[id] === 'bateria' ? ' na baterię' : ''), ZASILANIE[id] || 'korba');
  }
  writeFileSync(join(R, 'katalog', 'losowe.json'), JSON.stringify(wybrane) + '\n');
  console.log('Biblioteka: ' + wybrane.length + ' maszyn (' + Object.entries(rodzaje).map(([k, v]) => k + ' ' + v).join(', ') + '); odrzucone po przeglądzie: ' + odrzucone + ', powtórki: ' + powtorki);
  process.exit(wybrane.length >= Math.min(ile, 40) ? 0 : 1);
}
// zwykły przegląd: gotowe maszyny i cała biblioteka losowych — wszystko musi być bez kolizji i jeździć
let stoi = 0; const rodzaje = {}, grupy = {};
let biblioteka = []; try { biblioteka = JSON.parse(readFileSync(join(R, 'katalog/losowe.json'), 'utf8')); } catch (e) {}
biblioteka.forEach((dane, i) => {
  razem++; if (przeglad('biblioteka ' + i, dane, 12)) zle++;
  const m = new Model(kat); m.zPliku(dane); const r = rodzajMaszyny(m); rodzaje[r] = (rodzaje[r] || 0) + 1;
  // jeżdżące muszą przejechać próbę; każda maszyna z silnikiem musi nim coś napędzać
  // maszyna z napędem ręcznym (zapisany silnik w schowku) w Jedź stoi i czeka na „Popchnij” — próbę jazdy robi wersja z silnikiem
  // maszyna bez silnika (baza „na korbę”, Michał 3.12.2026) w Jedź stoi i czeka na „Popchnij” — próbę jazdy robią tylko maszyny z silnikiem
  const reczna = !m.elementy.some(e => m.czesc(e).silnik);
  if ((dane.rodzaj || 'jezdzi') === 'jezdzi' && !reczna && !jedzie(m)) { stoi++; console.log('biblioteka ' + i + ' (' + r + '): NIE JEDZIE'); }
  { const mech = new Mechanika(m); mech.przelicz(); if (silnikBezRoboty(m, mech)) { stoi++; console.log('biblioteka ' + i + ' (' + r + '): SILNIK NICZEGO NIE NAPĘDZA'); } }
  grupy[dane.rodzaj || 'jezdzi'] = (grupy[dane.rodzaj || 'jezdzi'] || 0) + 1;
});
console.log('Biblioteka losowych: ' + biblioteka.length + ' maszyn (' + Object.entries(rodzaje).map(([k, v]) => k + ' ' + v).join(', ') + '); nie jedzie: ' + stoi);
zle += stoi;
console.log('Grupy: ' + JSON.stringify(grupy));
console.log(zle ? `Z kolizjami: ${zle} z ${razem}.` : `Bez kolizji: ${razem} maszyn.`);
process.exitCode = zle ? 1 : 0;

// Sprawdziany katalogu i składania (bez okna): node scripts/sprawdzian-katalog.mjs
// Każdy zgłoszony błąd najpierw dopisujemy tu jako przypadek, potem go naprawiamy.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../renderer/katalog.js';
import { Model } from '../renderer/model.js';
import { punkt } from '../renderer/macierze.js';
import { zbuduj, lacznik, probka, manifold } from '../renderer/bryly.js';
import { Mechanika } from '../renderer/mechanika.js';
import { losuj } from '../renderer/losuj.js';
import { wykonaj } from '../renderer/budowa.js';
import { nowaCzesc, zbudujModel, wyjmijJson, systemCzesci, systemModelu } from '../renderer/claude.js';
import { doDruku, uloz, mf3, stl, STOL, MARGINES } from '../renderer/druk.js';

const R = fileURLToPath(new URL('../renderer/', import.meta.url));
const kat = await K.wczytajKatalog(async u => JSON.parse(readFileSync(join(R, u), 'utf8')));
let zle = 0, ile = 0;
const ok = (w, opis) => { ile++; if (!w) { zle++; console.log('ŹLE: ' + opis); } };
const blisko = (a, b, e = 1e-6) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < e);

/* --- kalkulator --- */
const W = (s, c = {}) => K.wyrazenie(s)(c);
ok(W('1 + 2*3') === 7, 'kolejność działań');
ok(W('-(2 - 5) * 2') === 6, 'minus i nawiasy');
ok(W("a == 'klin' ? 1 : 2", { a: 'klin' }) === 1, 'warunek z napisem');
ok(W('floor((10 - 2)/2) + 1') === 5, 'funkcje');
for (const zly of ['1 +', 'alert(1)', 'a.b', '1; 2', 'x[0]', '"a"']) { let rzucil = false; try { W(zly, { x: 1, a: 1 }); } catch (e) { rzucil = true; } ok(rzucil, 'odrzuca „' + zly + '”'); }

/* --- każda część przy wartościach domyślnych, najmniejszych i największych --- */
for (const [id, c] of Object.entries(kat.czesci)) {
  const warianty = [K.domyslne(c)];
  for (const skr of ['min', 'max']) { const p = K.domyslne(c); for (const x of c.parametry) if (x.typ !== 'lista') p[x.id] = x[skr]; warianty.push(p); }
  for (const x of c.parametry) if (x.typ === 'lista') for (const o of x.opcje) warianty.push({ ...K.domyslne(c), [x.id]: o.id });
  for (const p of warianty) {
    const opis = id + ' ' + JSON.stringify(p);
    let b = [], z = [];
    try { b = K.bryla(kat, c, p); z = K.zaczepy(kat, c, p); } catch (e) { ok(false, opis + ': ' + e.message); continue; }
    ok(b.length > 0, opis + ': ma bryłę');
    ok(b.every(x => (x.rozmiar || [x.r, x.h, x.grubosc].filter(v => v !== undefined)).every(v => v > 0)), opis + ': wymiary dodatnie');
    ok(z.length > 0 && new Set(z.map(x => x.id)).size === z.length, opis + ': zaczepy bez powtórzeń');
    // zaczepy w rastrze Technic: co pół modułu (10 jednostek), kierunek wzdłuż osi
    ok(z.every(x => x.p.every(v => Math.abs(v / 10 - Math.round(v / 10)) < 1e-9)), opis + ': zaczepy w rastrze');
    ok(z.every(x => x.n.filter(v => v !== 0).length === 1 && Math.abs(Math.hypot(...x.n) - 1) < 1e-9), opis + ': kierunki wzdłuż osi');
    ok(K.mocowanie(kat, c, p).every(m => z.some(x => x.id === m)), opis + ': mocowanie wskazuje istniejące zaczepy');
  }
}

/* --- prawdziwe bryły: szczelne, w jednym kawałku, z wyciętymi otworami --- */
const W3 = await manifold();
for (const [id, c] of Object.entries(kat.czesci)) {
  const warianty = [K.domyslne(c)];
  for (const skr of ['min', 'max']) { const p = K.domyslne(c); for (const x of c.parametry) if (x.typ !== 'lista') p[x.id] = x[skr]; warianty.push(p); }
  for (const x of c.parametry) if (x.typ === 'lista') for (const o of x.opcje) warianty.push({ ...K.domyslne(c), [x.id]: o.id });
  for (const p of warianty) {
    const opis = 'bryła ' + id + ' ' + JSON.stringify(p);
    try {
      const pr = K.bryla(kat, c, p), r = zbuduj(W3, pr, K.zaczepy(kat, c, p), K.goraDruku(c)), bez = zbuduj(W3, pr, [], K.goraDruku(c));
      ok(!r.blad && r.kawalki === 1, opis + ': szczelna i w jednym kawałku (kawałków: ' + r.kawalki + ')');
      ok(r.objetosc > 0 && r.objetosc < bez.objetosc, opis + ': otwory są wycięte');
      ok(r.objetosc > 0.25 * bez.objetosc, opis + ': otwory nie zjadły części');
    } catch (e) { ok(false, opis + ': ' + e.message); }
  }
}

/* --- składanie --- */
const m = new Model(kat);
const k1 = m.dodaj('kadlub');
ok(m.miejsca('kolo').length === 8, 'kadłub 10 modułów ma 8 otworów na oś (dwa środkowe zajmuje mocowanie od spodu)');
const w = m.dodaj('kolo', m.miejsca('kolo')[0]);
const os = m.el(w.rodzic), w2 = m.el(w.para);
ok(os && os.typ === 'os' && os.parametry.dlugosc === 10, 'oś dobrana do kadłuba 6 i kół 2 (6 + 2·2 = 10)');
const pk = punkt(m.uklad().get(w.id).m, [0, 0, 0]), pk2 = punkt(m.uklad().get(w2.id).m, [0, 0, 0]);
ok(blisko(pk, [-90, 80, 10]) && blisko(pk2, [-90, -80, 10]), 'koła na osi po obu stronach kadłuba: ' + pk + ' / ' + pk2);
ok(m.miejsca('kolo').length === 7, 'zajęty otwór znika z wolnych');
const k2 = m.dodaj('kadlub', m.miejsca('kadlub').find(x => x.z.id === 'gora:4:2'));
const pkk = punkt(m.uklad().get(k2.id).m, [0, 0, 0]);
ok(blisko(pkk, [0, 0, 40]), 'drugi kadłub stoi na górze, w rastrze: ' + pkk);
ok(m.elementy.filter(e => e.typ === 'kolek-tarcie' && e.nalezy === k2.id).length === 2, 'dwa kołki pod drugim kadłubem');
ok(m.uklad().get(k2.id).ostrzezenia.length === 0, 'bez ostrzeżeń');
// zmiana wymiaru rodzica: element zostaje i przechodzi do najbliższego istniejącego otworu
m.ustawParametr(k1, 'dl', 4);
ok(m.el(k2.id) && !!m.zaczep(k1, k2.zaczepRodzica) && !m.zaczep(k1, k2.zaczepRodzica).poza, 'krótszy kadłub: część zostaje, w istniejącym otworze (' + k2.zaczepRodzica + ')');
m.ustawParametr(k1, 'dl', 10);
m.ustawParametr(w, 'srednica', 72);
ok(w2.parametry.srednica === 72, 'para kół zmienia się razem');
// zapis i odczyt
const t = JSON.stringify(m.doPliku()), m2 = new Model(kat); m2.zPliku(JSON.parse(t));
ok(JSON.stringify(m2.doPliku()) === t, 'zapis i odczyt bez zmian');
// usuwanie
const usu = m.usun(w.id);
ok(!m.el(w.id) && m.el(w2.id) && m.el(os.id), 'usunięcie jednego koła zostawia drugie i oś');
m.usun(w2.id);
ok(!m.el(os.id), 'oś bez kół znika');
m.usun(k2.id);
ok(!m.elementy.some(e => e.typ === 'kolek-tarcie'), 'kołki znikają z kadłubem');
let rzucil = false; try { new Model(kat).zPliku({ format: 'inny' }); } catch (e) { rzucil = true; } ok(rzucil, 'obcy plik odrzucony');

/* --- przypadki z recenzji 3.12.2026 --- */
for (const zly of ['constructor', 'toString()', '__proto__', 'valueOf()']) { let r = false; try { W(zly, {}); } catch (e) { r = true; } ok(r, 'kalkulator odrzuca nazwę z prototypu: ' + zly); }
{ const c = JSON.parse(JSON.stringify(kat.czesci.kolo)); c.bryla[1].ile = 1e9; let r = false; try { K.bryla(kat, c, K.domyslne(c)); } catch (e) { r = true; } ok(r, 'za duże „powtorz” daje błąd zamiast zawieszenia'); }
{ const c = JSON.parse(JSON.stringify(kat.czesci.kadlub)); c.zaczepy[0].i = [0, 1e8]; let r = false; try { K.zaczepy(kat, c, K.domyslne(c)); } catch (e) { r = true; } ok(r, 'za duży zakres zaczepów daje błąd'); }
ok(K.popraw(kat.czesci.kadlub.parametry[1], null) === 10, 'brak wartości w pliku = wartość domyślna');
{ const m3 = new Model(kat), w3 = m3.zPliku({ format: 'klocki', wersja: 1, elementy: [{ id: 1, typ: 'constructor', parametry: {} }, { id: 2, typ: 'kadlub', parametry: {}, rodzic: 2, zaczepRodzica: 'gora:0:0', zaczep: 'spod:0:0' }] });
  ok(w3.pominiete === 1 && m3.elementy.length === 1, 'nieznany typ (także z prototypu) pominięty, reszta wczytana');
  ok(m3.uklad().get(2).ostrzezenia.length > 0, 'element przypięty sam do siebie dostaje ostrzeżenie'); }
{ const m4 = new Model(kat), a = m4.dodaj('kadlub'); m4.dodaj('kadlub', m4.miejsca('kadlub').find(x => x.z.id === 'gora:4:2'));
  ok(m4.miejsca('kadlub').every(x => x.el.id !== a.id || x.z.grupa !== 'gora'), 'otwory pod drugim kadłubem nie są wolne');
  ok(m4.miejsca('kadlub').some(x => x.el.id === a.id && x.z.grupa === 'bok' && x.strona === -1), 'część na kołkach można przypiąć też do boku (koniec otworu przelotowego)');
  const kk = m4.dodaj('kolo', m4.miejsca('kolo').find(x => x.el.id === a.id && x.z.id === 'bok:9'));
  m4.ustawParametr(a, 'dl', 4);
  ok(m4.el(kk.rodzic).zaczepRodzica === 'bok:3' && m4.uklad().get(kk.id).ostrzezenia.length === 0, 'po skróceniu kadłuba koła przechodzą do ostatniego otworu');
  m4.ustawParametr(m4.el(kk.rodzic), 'dlugosc', 4);
  ok(m4.uklad().get(kk.id).ostrzezenia.length > 0, 'ostrzeżenie osi (za krótka) widać na kole'); }

/* --- kolejne części: kołki, obrót, lustro, przenoszenie, powielanie --- */
{ const m5 = new Model(kat), h = m5.dodaj('kadlub'), kol = t => m5.elementy.filter(e => e.typ === t).length;
  const gdzie = id => m5.miejsca('kabina').find(x => x.el.id === h.id && x.z.id === id), srodek = e => punkt(m5.uklad().get(e.id).m, [0, 0, 0]);
  const kab = m5.dodaj('kabina', gdzie('gora:2:2'));
  ok(kol('kolek-tarcie') === 2 && blisko(srodek(kab), [-40, -10, 40]), 'kabina na dwóch kołkach, między otworami 2 i 3: ' + srodek(kab));
  const wz = m5.dodaj('wiezyczka', m5.miejsca('wiezyczka').find(x => x.el.id === kab.id));
  ok(kol('kolek-bez-tarcia') === 1 && m5.el(wz.rodzic) === kab, 'wieżyczka na jednym kołku bez tarcia, na kabinie');
  const ant = m5.dodaj('antena', gdzie('gora:8:0'));
  ok(blisko(srodek(ant), [80, -50, 40]), 'antena przy brzegu: ' + srodek(ant));
  m5.obroc(ant);
  ok(ant.obrot === 1 && blisko(srodek(ant), [70, -40, 40]) && m5.elementy.filter(e => e.nalezy === ant.id).length === 2, 'obrót o 90° wokół pierwszego kołka, kołki przepięte: ' + srodek(ant));
  const ant2 = m5.lustro(ant);
  ok(ant2 && blisko(srodek(ant2), [70, 40, 40]) && ant2.obrot === 3 && ant.para === ant2.id, 'lustro: druga antena po drugiej stronie: ' + (ant2 && srodek(ant2)));
  ok(m5.lustro(ant) === false, 'lustro drugi raz: miejsce po drugiej stronie jest zajęte');
  m5.ustawParametr(ant, 'wys', 8); ok(ant2.parametry.wys === 8, 'para z lustra zmienia się razem');
  const sm = m5.dodaj('smiglo', gdzie('gora:6:2'));
  const ile = m5.elementy.length;
  ok(m5.przenies(kab, gdzie('gora:5:3')) && blisko(srodek(kab), [20, 10, 40]) && m5.el(wz.rodzic) === kab && blisko(srodek(wz).slice(2), [80]), 'przeniesiona kabina zabiera wieżyczkę: ' + srodek(kab));
  ok(m5.elementy.length === ile, 'przenoszenie nie gubi ani nie mnoży kołków');
  ok(!m5.miejsca('antena', m5.galaz(kab.id)).some(x => x.el.id === kab.id || x.el.id === wz.id), 'części nie da się przenieść na samą siebie');
  const kk = m5.dodaj('kolo', m5.miejsca('kolo')[0], { srednica: 80, szer: 3 });
  ok(kk.parametry.srednica === 80 && m5.el(kk.para).parametry.szer === 3 && m5.el(kk.rodzic).parametry.dlugosc === 12, 'powielone koła mają swoje wymiary i dłuższą oś');
  ok(m5.el(kk.para).lustro === true, 'lewe koło jest odbiciem (felgą na zewnątrz)');
  const t5 = JSON.stringify(m5.doPliku()), m6 = new Model(kat); m6.zPliku(JSON.parse(t5)); ok(JSON.stringify(m6.doPliku()) === t5, 'zapis i odczyt modelu z wieloma częściami');
  ok([...m5.uklad().values()].every(u => u.ostrzezenia.length === 0), 'bez ostrzeżeń'); }

/* --- osie, części na osiach, belki na kołkach --- */
{ const m7 = new Model(kat), h = m7.dodaj('kadlub'), mj = (typ, f, par) => m7.miejsca(typ, null, par).find(f), sr = e => punkt(m7.uklad().get(e.id).m, [0, 0, 0]);
  const o1 = m7.dodaj('os', mj('os', x => x.z.id === 'bok:6')), o2 = m7.dodaj('os', mj('os', x => x.z.id === 'bok:8'));
  ok(o1.parametry.dlugosc === 8 && blisko(sr(o1), [30, 0, 10]), 'oś w otworze kadłuba 6: długość 8 (po module z każdej strony), w środku otworu');
  ok(!m7.miejsca('os').some(x => x.z.id === 'bok:6'), 'otwór z osią nie przyjmie drugiej osi');
  const wolne = m7.wolneNaOsi(o1, 1);
  ok(JSON.stringify(wolne) === '[-7,7]', 'na osi 8 w kadłubie 6 jest miejsce na część 1-modułową tuż przy bokach: ' + wolne);
  const g1 = m7.dodaj('zebatka', mj('zebatka', x => x.el === o1 && x.z.k === 7), { zeby: 8 }), g2 = m7.dodaj('zebatka', mj('zebatka', x => x.el === o2 && x.z.k === 7));
  ok(blisko(sr(g1), [30, 70, 10]) && blisko(sr(g2), [70, 70, 10]), 'zębatki na osiach obok boku kadłuba: ' + sr(g1) + ' / ' + sr(g2));
  ok(Math.hypot(...sr(g1).map((v, i) => v - sr(g2)[i])) === 40, 'zębatki 8 i 24 w otworach co 2 moduły: rozstaw 16 mm = (8 + 24)/2');
  ok(!m7.wolneNaOsi(o1, 1).includes(7), 'zajęte miejsce na osi znika');
  const kr = m7.dodaj('korba', mj('korba', x => x.el === o1 && x.z.k === -7));
  ok(kr.lustro === true && blisko(sr(kr), [30, -70, 10]), 'korba po drugiej stronie, odwrócona na zewnątrz');
  ok(m7.lustro(kr) === false, 'lustro korby: po drugiej stronie osi siedzi zębatka');
  m7.ustawParametr(o1, 'dlugosc', 6);
  ok(m7.uklad().get(g1.id).ostrzezenia.length > 0, 'skrócona oś: część, która się nie mieści, dostaje ostrzeżenie');
  m7.ustawParametr(o1, 'dlugosc', 12);
  ok(blisko(sr(g1), [30, 70, 10]) && m7.uklad().get(g1.id).ostrzezenia.length === 0, 'dłuższa oś: części zostają na miejscu');
  const b = m7.dodaj('belka', mj('belka', x => x.z.id === 'bok:0' && x.strona === -1));
  const pb = punkt(m7.uklad().get(b.id).m, [-60, 0, 0]);
  ok(blisko(pb, [-90, -70, 10]), 'belka przypięta pierwszym otworem do boku kadłuba, tuż przy nim: ' + pb);
  const kb = m7.elementy.filter(e => e.nalezy === b.id);
  ok(kb.length === 2 && kb.every(k => k.strona === -1), 'belka wzdłuż kadłuba: dwa kołki (pierwszy i najdalszy trafiony otwór): ' + kb.length);
  ok(!m7.miejsca('belka').some(x => x.el === h && x.z.id === 'bok:0' && x.strona === -1), 'koniec otworu z kołkiem jest zajęty');
  ok(m7.miejsca('os').some(x => x.el === b), 'oś można włożyć też w otwór belki');
  ok(!mj('kolo', x => x.el === o2 && x.z.k < 0, { szer: 2 }), 'na osi 8 nie ma miejsca na koło szerokie na 2 moduły');
  m7.ustawParametr(o2, 'dlugosc', 10);
  const k1 = m7.dodaj('kolo', mj('kolo', x => x.el === o2 && x.z.k < 0, { szer: 2 }));
  ok(k1.rodzic === o2.id && k1.lustro === true && k1.para == null, 'pojedyncze koło na istniejącej osi');
  m7.usun(k1.id); ok(m7.el(o2.id), 'oś włożona osobno zostaje po zdjęciu koła');
  const t7 = JSON.stringify(m7.doPliku()), m8 = new Model(kat); m8.zPliku(JSON.parse(t7)); ok(JSON.stringify(m8.doPliku()) === t7, 'zapis i odczyt modelu z osiami i belką (strona, auto)'); }

/* --- mechanika: zazębienia, przełożenia, blokada --- */
{ const m9 = new Model(kat), h = m9.dodaj('kadlub'), mj = (typ, f, par) => m9.miejsca(typ, null, par).find(f), mech = new Mechanika(m9);
  const o1 = m9.dodaj('os', mj('os', x => x.z.id === 'bok:6'), { dlugosc: 12 }), o2 = m9.dodaj('os', mj('os', x => x.z.id === 'bok:8'), { dlugosc: 12 });
  const g1 = m9.dodaj('zebatka', mj('zebatka', x => x.el === o1 && x.z.k === 7), { zeby: 8 }), g2 = m9.dodaj('zebatka', mj('zebatka', x => x.el === o2 && x.z.k === 7));
  const kolo = m9.dodaj('kolo', mj('kolo', x => x.el === o2 && x.z.k === -8, { szer: 2 })), kr = m9.dodaj('korba', mj('korba', x => x.el === o1 && x.z.k === -7));
  const wz = m9.dodaj('wiezyczka', mj('wiezyczka', x => x.z.id === 'gora:1:2'));
  mech.przelicz();
  ok(mech.wirniki.size === 3 && mech.zazebienia.length === 1 && mech.konflikty.length === 0, 'dwie osie i wieżyczka to trzy wirniki, jedno zazębienie: ' + mech.wirniki.size + ' / ' + mech.zazebienia.length);
  const w1 = mech.wirnik(kr.id), w2 = mech.wirnik(kolo.id);
  ok(w1 && w1.id === o1.id && w2 && w2.id === o2.id && mech.wirnik(wz.id).luzny && !mech.wirnik(h.id), 'korba kręci osią 1, koło siedzi na osi 2, kadłub stoi');
  const q = mech.przelozenia(w1).find(x => x.w === w2).q;
  ok(Math.abs(q + 1 / 3) < 1e-9, 'zębatki 8 → 24: koło kręci się 3 razy wolniej, w przeciwną stronę (q = ' + q + ')');
  // zęby trafiają w luki: ząb pierwszej zębatki w punkcie styku ↔ luka drugiej, także po obrocie
  const faza = () => { const u = m9.uklad(), kat = (id, e1) => { const t = punkt(u.get(id).m, [0, 0, 1]).map((v, i) => v - punkt(u.get(id).m, [0, 0, 0])[i]); return Math.atan2(t[2] * e1, t[0] * e1); };
    const a = -kat(g1.id, 1) * 8, b = (Math.PI - kat(g2.id, -1) - Math.PI) * 24; return Math.cos(a) + Math.cos(b); };
  const f0 = faza(); mech.krec(w1, 37); mech.przelicz(); const f1 = faza(); mech.krec(w1, 211); const f2 = faza();
  ok(Math.abs(f0) < 1e-6 && Math.abs(f1) < 1e-6 && Math.abs(f2) < 1e-6, 'zęby zostają w lukach przed obrotem i po nim: ' + [f0, f1, f2].map(x => x.toFixed(4)));
  const k0 = o2.kat; mech.krec(w1, 90); ok(Math.abs(zawin360(o2.kat - k0) + 30) < 1e-6, 'ćwierć obrotu korby = 30° koła w drugą stronę: ' + zawin360(o2.kat - k0));
  const kz = wz.kat; mech.krec(mech.wirnik(wz.id), 45); ok(Math.abs(wz.kat - kz - 45) < 1e-9 && Math.abs(zawin360(o2.kat - k0) + 30) < 1e-6, 'wieżyczka obraca się sama');
  // druga para zębatek o innym przełożeniu na tych samych osiach: mechanizm się blokuje, ale model zostaje
  m9.dodaj('zebatka', mj('zebatka', x => x.el === o1 && x.z.k === 9), { zeby: 16 }); m9.dodaj('zebatka', mj('zebatka', x => x.el === o2 && x.z.k === 9), { zeby: 16 });
  mech.przelicz();
  ok(mech.konflikty.some(k => k.rodzaj === 'blokada') && mech.krec(mech.wirnik(kr.id), 10) === false, 'dwa różne przełożenia między tymi samymi osiami: blokada, kręcenie nic nie zmienia'); }
function zawin360(x) { x = ((x % 360) + 360) % 360; return x > 180 ? x - 360 : x; }

/* --- uwagi: kolizje i rozmiar stołu (tylko ostrzeżenia) --- */
{ const mA = new Model(kat), h = mA.dodaj('kadlub'), kk = mA.dodaj('kolo', mA.miejsca('kolo')[0]), mj = (typ, f) => mA.miejsca(typ).find(f);
  const kab = mA.dodaj('kabina', mj('kabina', x => x.z.id === 'gora:4:2')), ant = mA.dodaj('antena', mj('antena', x => x.z.id === 'gora:7:0'));
  ok(mA.uwagi().size === 0, 'zwykły pojazd nie ma kolizji: ' + [...mA.uwagi().values()].flat());
  mA.ustawParametr(h, 'sz', 8);
  ok(mA.uwagi().size === 0, 'szerszy kadłub nie wchodzi w koła — koła się odsuwają: ' + [...mA.uwagi().values()].flat());
  const zk = kk.zaczepRodzica; kk.zaczepRodzica = 'poz:4'; mA.zmiana();
  ok(mA.uwagi().has(kk.id) && mA.uwagi().has(h.id), 'koło wsunięte w kadłub: ostrzeżenie na kadłubie i kole');
  kk.zaczepRodzica = zk; mA.zmiana();
  mA.ustawParametr(h, 'sz', 6); ok(mA.uwagi().size === 0, 'po cofnięciu wymiaru ostrzeżenie znika');
  mA.ustawParametr(kab, 'rozmiar', 6); mA.ustawParametr(kab, 'wys', 4);
  ok(mA.uwagi().has(ant.id) && mA.uwagi().has(kab.id), 'duża kabina wchodzi w antenę');
  mA.ustawParametr(kab, 'rozmiar', 2);
  const sk = mA.dodaj('skrzydla', mj('skrzydla', x => x.z.id === 'gora:7:2')); mA.ustawParametr(sk, 'rozp', 25);
  ok(!(mA.uwagi().get(sk.id) || []).some(t => /stole/.test(t)), 'skrzydła 200 mm mieszczą się na stole');
  const m10 = new Model(kat), hh = m10.dodaj('kadlub'); m10.ustawParametr(hh, 'dl', 20);
  ok(m10.uwagi().size === 0, 'kadłub 160 mm mieści się na stole'); }

/* --- Losuj i gotowe modele: zawsze poprawny, czysty model --- */
{ let zleL = 0, malo = 0, bezKol = 0; const typy = new Set();
  for (let z = 1; z <= 60; z++) {
    const mL = new Model(kat); mL.zPliku(losuj(kat, z));
    const czyste = [...mL.uklad().values()].every(u => !u.ostrzezenia.length) && mL.uwagi().size === 0; if (!czyste) zleL++;
    const cz = mL.elementy.filter(e => !mL.czesc(e).lacznik); for (const e of cz) typy.add(e.typ);
    if (cz.length < 4) malo++; if (cz.filter(e => e.typ === 'kolo').length < 2) bezKol++;
  }
  ok(zleL === 0, 'Losuj: 60 pojazdów bez kolizji i ostrzeżeń (z błędem: ' + zleL + ')');
  ok(malo === 0 && bezKol === 0, 'Losuj: każdy pojazd ma koła i co najmniej cztery części (za małych: ' + malo + ', bez kół: ' + bezKol + ')');
  ok(typy.size >= 8, 'Losuj używa wielu rodzajów części: ' + [...typy].join(', '));
  ok(JSON.stringify(losuj(kat, 7)) === JSON.stringify(losuj(kat, 7)) && JSON.stringify(losuj(kat, 7)) !== JSON.stringify(losuj(kat, 8)), 'ten sam numer daje ten sam pojazd, inny numer — inny');
  ok(kat.modele.length === 5, 'jest pięć gotowych modeli');
  for (const g of kat.modele) {
    const mG = new Model(kat), w = mG.zPliku(JSON.parse(readFileSync(join(R, 'katalog/modele', g.id + '.klocki'), 'utf8')));
    ok(!w.pominiete && mG.elementy.length > 5 && [...mG.uklad().values()].every(u => !u.ostrzezenia.length) && mG.uwagi().size === 0, 'gotowy model „' + g.nazwa + '” wczytuje się czysto');
  } }

/* --- sprawdzian przepisu: wbudowane części przechodzą, zepsute i obce nie --- */
for (const [id, c] of Object.entries(kat.czesci)) {
  const w = K.sprawdzPrzepis(kat, c);
  ok(w.bledy.length === 0, 'przepis „' + id + '” przechodzi sprawdzian: ' + w.bledy.join(' | '));
  if (w.czesc) ok(JSON.stringify(K.bryla(kat, w.czesc, K.domyslne(w.czesc)).map(x => [x.ksztalt, x.macierz])) === JSON.stringify(K.bryla(kat, c, K.domyslne(c)).map(x => [x.ksztalt, x.macierz])), 'oczyszczona kopia „' + id + '” daje tę samą bryłę');
}
{ const wz = JSON.parse(JSON.stringify(kat.czesci.antena)), zly = (f, opis) => { const c = JSON.parse(JSON.stringify(wz)); f(c); ok(K.sprawdzPrzepis(kat, c).bledy.length > 0, 'sprawdzian przepisu odrzuca: ' + opis); };
  zly(c => { c.bryla[0].rozmiar[0] = 'constructor'; }, 'nazwę z prototypu w wyrażeniu');
  zly(c => { c.bryla[1].r = 'fetch(1)'; }, 'obcą funkcję');
  zly(c => { c.zaczepy[0].p[0] = '(i - 0.5)*M + 3'; }, 'zaczep poza rastrem');
  zly(c => { c.mocowanie = [['nie-ma', 0]]; }, 'mocowanie bez zaczepu');
  zly(c => { c.bryla.push({ ksztalt: 'powtorz', os: 'z', ile: 100000, elementy: [{ ksztalt: 'kula', r: 5 }] }); }, 'za dużo powtórzeń');
  zly(c => { c.parametry[0].max = 400; }, 'część większą niż stół');
  zly(c => { c.id = '../../x'; }, 'złe id');
  zly(c => { c.bryla[0].ksztalt = 'skrypt'; }, 'nieznany kształt');
  const cz = K.sprawdzPrzepis(kat, { ...wz, onclick: 'alert(1)', ikona: [['script', { src: 'x' }], ['path', { d: 'M1 1', onload: 'x' }]] }).czesc;
  ok(cz && cz.onclick === undefined && cz.pochodzenie === 'claude', 'nieznane pola przepisu nie przechodzą do części'); }

/* --- Claude: rozmowa z poprawkami na udawanych odpowiedziach (bez sieci) --- */
{ const rog = { format: 'klocki-czesc', id: 'rog', nazwa: 'Róg', rola: 'dodatek', ikona: [['path', { d: 'M6 22h10L22 5z' }]],
    parametry: [{ id: 'wys', nazwa: 'Wysokość', typ: 'moduly', min: 1, max: 5, domyslnie: 3 }, { id: 'ksztalt', nazwa: 'Kształt', typ: 'lista', opcje: [{ id: 'ostry', nazwa: 'Ostry' }, { id: 'tepy', nazwa: 'Tępy' }], domyslnie: 'ostry' }],
    zmienne: { H: 'M - 1 + wys*M' },
    bryla: [{ ksztalt: 'prostopadloscian', srodek: [0, 0, 'M/2'], rozmiar: ['2*M - LUZ', 'M - LUZ', 'M - LUZ'] },
      { ksztalt: 'walec', os: 'z', srodek: [0, 0, 'M - 2 + wys*M/2'], r: 8, r2: "ksztalt == 'ostry' ? 1.5 : 5", h: 'wys*M' }],
    zaczepy: [{ grupa: 'spod', typ: 'okragly', rola: 'podstawa', i: [0, 1], p: ['(i - 0.5)*M', 0, 0], n: [0, 0, -1] }],
    mocowanie: [['spod', 0], ['spod', 1]], druk: { gora: [0, 0, 1] } };
  const zly = JSON.parse(JSON.stringify(rog)); zly.zaczepy[0].p[0] = '(i - 0.5)*M + 4';
  const odp = o => 'Oto część.\n```json\n' + JSON.stringify(o) + '\n```', pytania = [];
  const udawany = lista => async (system, messages) => { pytania.push({ system, messages: JSON.parse(JSON.stringify(messages)) }); return lista.shift(); };
  const policz = async d => zbuduj(W3, d.prymitywy, d.zaczepy, d.gora);
  ok(wyjmijJson('bla ```json\n{"a": 1}\n``` bla').a === 1 && wyjmijJson('{"b": 2}').b === 2 && wyjmijJson('nic') === null, 'wyjmowanie bloku JSON z odpowiedzi');
  const r1 = await nowaCzesc(kat, 'róg jak u jednorożca', { zapytaj: udawany([{ text: odp(zly) }, { text: odp(rog) }]), policzBryle: policz, zajete: ['rog'] });
  ok(r1.bledy.length === 0 && r1.proby === 2 && r1.wynik && r1.wynik.id === 'rog-2' && r1.wynik.pochodzenie === 'claude', 'nowa część: błędna odpowiedź wraca do poprawki, druga przechodzi; zajęte id dostaje numer');
  ok(pytania[1].messages.length === 3 && /poza rastrem/.test(pytania[1].messages[2].content) && pytania[0].system === pytania[1].system, 'druga próba dostaje listę błędów i ten sam (stały) opis formatu');
  const dziura = JSON.parse(JSON.stringify(rog)); dziura.bryla[1].srodek = [0, 0, 200];
  const r2 = await nowaCzesc(kat, 'x', { zapytaj: udawany([{ text: odp(dziura) }, { text: odp(dziura) }, { text: odp(dziura) }]), policzBryle: policz });
  ok(r2.bledy.length > 0 && r2.proby === 3 && /kawałk/.test(r2.bledy[0]), 'część w dwóch kawałkach nie przechodzi nawet po trzech próbach: ' + r2.bledy[0]);
  const r3 = await nowaCzesc(kat, 'x', { zapytaj: udawany([{ error: 'klucz' }]) }); ok(r3.blad === 'klucz', 'błąd połączenia wraca jako kod');
  // model z części od Claude'a i z półki
  const kat2 = { ...kat, czesci: { ...kat.czesci, [r1.wynik.id]: r1.wynik } };
  const plan = { nazwa: 'Jednorożec', kroki: [{ id: 'k', typ: 'kadlub', parametry: { dl: 16, sz: 5, wys: 2 } }, { id: 'a', typ: 'kolo', na: 'k', zaczep: 'bok:1', parametry: { srednica: 32 } }, { typ: 'kolo', na: 'k', zaczep: 'bok:14', parametry: { srednica: 32 } },
    { id: 'kab', typ: 'kabina', na: 'k', zaczep: 'gora:3:2', parametry: { rozmiar: 2 } }, { typ: 'rog-2', na: 'k', zaczep: 'gora:12:2' }, { typ: 'antena', na: 'k', zaczep: 'gora:10:0', lustro: true },
    { id: 'o', typ: 'os', na: 'k', zaczep: 'bok:5', parametry: { dlugosc: 10 } }, { typ: 'korba', na: 'o', zaczep: 'poz:-6', parametry: { dl: 2 } }, { typ: 'zebatka', na: 'o', zaczep: 'poz:6', parametry: { zeby: 8 } }] };
  const zlyPlan = JSON.parse(JSON.stringify(plan)); zlyPlan.kroki[4].zaczep = 'gora:40:2';
  const w1 = wykonaj(kat2, zlyPlan);
  ok(w1.bledy.length === 1 && /Wolne miejsca/.test(w1.bledy[0]), 'plan ze złym miejscem: błąd podaje wolne miejsca');
  const r4 = await zbudujModel(kat2, 'jednorożca na kołach', { zapytaj: udawany([{ text: odp(zlyPlan) }, { text: odp(plan) }]) });
  ok(r4.bledy.length === 0 && r4.proby === 2 && r4.wynik.nazwa === 'Jednorożec' && r4.wynik.model.elementy.some(e => e.typ === 'rog-2') && r4.wynik.model.elementy.filter(e => e.typ === 'antena').length === 2, 'model z opisu: po poprawce powstaje, z częścią od Claude\'a, lustrem i korbą na osi');
  ok(/nie ma dla niej żadnego wolnego miejsca|Wolne miejsca/.test(wykonaj(kat2, { kroki: [...plan.kroki, { typ: 'korba', na: 'a.os', zaczep: 'poz:-9' }] }).bledy.join(' ')), 'oś pod parą kół jest na wymiar: korba się na niej nie mieści i plan dostaje jasny błąd');
  const kolizja = JSON.parse(JSON.stringify(plan)); kolizja.kroki[1].parametry.srednica = 96; kolizja.kroki[2].parametry.srednica = 96; kolizja.kroki[2].zaczep = 'bok:3';
  ok(wykonaj(kat2, kolizja).bledy.some(t => /wchodzą w siebie/.test(t)), 'plan z kolizją wraca do poprawki');
  ok(systemCzesci(kat).length > 3000 && systemModelu(kat).includes('zebatka') && !/Date|\d{4}-\d\d-\d\d/.test(systemCzesci(kat)), 'opis formatu jest stały (bez dat), więc nadaje się do pamięci podręcznej zapytań'); }

/* --- przypadki z recenzji 3.12.2026 (noc) --- */
{ const sk = kat.czesci.skrzydla.parametry.find(p => p.id === 'rozp');
  ok([5, 7, 11, 23, 25].every(v => K.popraw(sk, v) === v) && K.popraw(sk, 6.2) === 7 && K.popraw(sk, 99) === 25 && K.popraw(sk, null) === 11, 'krok parametru liczy się od najmniejszej wartości (5, 7, 9…), a nie od zera');
  ok(K.domyslne(kat.czesci.skrzydla).rozp === 11 && K.kontekst(kat, kat.czesci.skrzydla, { rozp: 11 }).rozp === 11, 'skrzydła z półki mają 11 modułów, jak pokazuje suwak');
  const wz = JSON.parse(JSON.stringify(kat.czesci.antena));
  ok(K.sprawdzPrzepis(kat, { ...wz, id: 'os' }).bledy.length > 0 && K.sprawdzPrzepis(kat, { ...wz, id: 'kolek-tarcie' }).bledy.length > 0, 'część nie może nazywać się jak łącznik programu');
  const mX = new Model({ ...kat, czesci: { ...kat.czesci, os: { ...wz, id: 'os', pochodzenie: 'claude' } } }); const hX = mX.dodaj('kadlub'), kX = mX.dodaj('kolo', mX.miejsca('kolo')[0]);
  ok(mX.el(kX.rodzic).parametry.dlugosc === 10 && mX.uklad().get(kX.id).ostrzezenia.length === 0, 'nawet gdyby taka część trafiła do katalogu, oś LEGO zostaje osią');
  const dziura = JSON.parse(JSON.stringify(wz)); dziura.bryla[1].r = '5 + 1/abs(wys - 5) * 0'; dziura.bryla[1].h = "wys == 6 ? 'x' : wys*M";
  ok(K.sprawdzPrzepis(kat, dziura).bledy.length > 0, 'sprawdzian przepisu próbuje każdej wartości suwaka, nie tylko skrajnych');
  ok(K.sprawdzPrzepis(kat, { ...wz, naOsi: 'nieznana' }).bledy.length > 0, '„naOsi” jest liczone na próbę');
  ok(K.sprawdzPrzepis(kat, { ...wz, zmienne: { a: "'x' + 'x'" } }).bledy.length > 0, 'napisów nie da się sklejać w wyrażeniach');
  { const c = JSON.parse(JSON.stringify(wz)); c.bryla.push({ ksztalt: 'powtorz', os: 'z', ile: 256, elementy: Array.from({ length: 30 }, () => ({ ksztalt: 'kula', r: 5 })) }); ok(K.sprawdzPrzepis(kat, c).bledy.length > 0, 'granica 1024 brył liczy bryły, nie powtórzenia'); }
  // część, której przepis wykłada się przy jakiejś wartości, nie wykłada modelu
  const zla = JSON.parse(JSON.stringify(wz)); zla.id = 'zla'; zla.bryla[1].h = "wys == 4 ? nieznana : wys*M";
  const mZ = new Model({ ...kat, czesci: { ...kat.czesci, zla } }), hZ = mZ.dodaj('kadlub'), eZ = mZ.dodaj('zla', mZ.miejsca('zla')[0]);
  mZ.ustawParametr(eZ, 'wys', 4); let rzucil2 = false; try { mZ.uklad(); mZ.uwagi(); mZ.miejsca('antena'); new Mechanika(mZ).przelicz(); } catch (e) { rzucil2 = true; }
  ok(!rzucil2 && mZ.uklad().get(eZ.id).ostrzezenia.some(t => /nie da się policzyć/.test(t)), 'zepsuty przepis daje ostrzeżenie zamiast wyjątku');
  // kołki: nie do otworu z osią, od nowa po zmianie wymiarów
  const mB = new Model(kat), hB = mB.dodaj('kadlub'), mjB = (typ, f, par) => mB.miejsca(typ, null, par).find(f);
  mB.dodaj('os', mjB('os', x => x.z.id === 'bok:2')); const bel = mB.dodaj('belka', mjB('belka', x => x.z.id === 'bok:0' && x.strona === -1), { dl: 3 });
  const kB = () => mB.elementy.filter(e => e.nalezy === bel.id).map(e => e.zaczepRodzica).sort().join(',');
  ok(kB() === 'bok:0,bok:1', 'drugi kołek belki omija otwór, w którym siedzi oś (bok:2), i trafia w bok:1: ' + kB());
  mB.ustawParametr(bel, 'dl', 9); ok(kB() === 'bok:0,bok:8', 'dłuższa belka dostaje kołek w najdalszym trafionym otworze: ' + kB());
  mB.ustawParametr(bel, 'dl', 2); ok(kB() === 'bok:0,bok:1', 'po skróceniu belki nie zostaje wiszący kołek: ' + kB());
  // przeniesione koła: pusta oś (dodana z kołami) znika
  const mK = new Model(kat), hK = mK.dodaj('kadlub'), k1 = mK.dodaj('kolo', mK.miejsca('kolo')[0], { szer: 1 }), osK = mK.el(k1.rodzic), o2 = mK.dodaj('os', mK.miejsca('os')[3], { dlugosc: 12 });
  for (const k of [k1, mK.el(k1.para)]) mK.przenies(k, mK.miejsca('kolo', mK.galaz(k.id), mK.parametry(k), true).find(x => x.el === o2));
  ok(!mK.el(osK.id) && mK.el(k1.id).rodzic === o2.id, 'oś dodana z kołami znika, gdy oba koła przeniesie się na inną oś');
  // lustro kadłuba na kadłubie nie udaje odbicia
  const mL = new Model(kat), hL = mL.dodaj('kadlub', null, { dl: 12, sz: 8 }), h2 = mL.dodaj('kadlub', mL.miejsca('kadlub').find(x => x.z.id === 'gora:2:1'), { dl: 4, sz: 4 }), ileL = mL.elementy.length;
  ok(mL.lustro(h2) === false && mL.elementy.length === ileL, 'część, której mocowanie nie leży na środku, nie daje się odbić (i nic po próbie nie zostaje)');
  // plan Claude'a: wymiary spoza zakresu są poprawiane
  const wP = wykonaj(kat, { kroki: [{ id: 'k', typ: 'kadlub' }, { id: 'a', typ: 'kolo', na: 'k', zaczep: 'bok:1', parametry: { szer: 9, srednica: 33 } }] });
  ok(wP.model.elementy.find(e => e.typ === 'kolo').parametry.szer === 4 && wP.model.elementy.find(e => e.typ === 'kolo').parametry.srednica === 32, 'plan z wymiarami spoza zakresu dostaje najbliższe dozwolone');
  // uszkodzony plik z pętlą rodziców nie zawiesza mechaniki
  const mP = new Model(kat); mP.zPliku({ format: 'klocki', wersja: 1, elementy: [{ id: 2, typ: 'os', parametry: { dlugosc: 6 }, rodzic: 3, zaczep: 'poz:0', zaczepRodzica: 'piasta' }, { id: 3, typ: 'zebatka', parametry: {}, rodzic: 2, zaczep: 'piasta', zaczepRodzica: 'poz:3' }] });
  let rzucil3 = false; try { new Mechanika(mP).przelicz(); mP.uwagi(); } catch (e) { rzucil3 = true; } ok(!rzucil3, 'pętla rodziców w pliku nie wykłada mechaniki');
  // model z częścią od Claude'a niesie jej przepis; bez przepisu kołki nie zostają sierotami
  const rog2 = K.sprawdzPrzepis(kat, { ...wz, id: 'moja-antena' }).czesc, katC = { ...kat, czesci: { ...kat.czesci, 'moja-antena': rog2 } };
  const mC = new Model(katC), hC = mC.dodaj('kadlub'); mC.dodaj('moja-antena', mC.miejsca('moja-antena')[0]); const plikC = mC.doPliku();
  ok(Array.isArray(plikC.czesci) && plikC.czesci[0].id === 'moja-antena' && !new Model(kat).doPliku().czesci, 'plik modelu zawiera przepisy użytych części od Claude\'a (i tylko wtedy)');
  const mD = new Model(kat), wD = mD.zPliku(JSON.parse(JSON.stringify(plikC)));
  ok(wD.pominiete === 3 && mD.elementy.length === 1, 'bez przepisu część jest pomijana razem ze swoimi kołkami: ' + wD.pominiete); }

/* --- druk: pozycja do druku, układanie na płytach, pliki --- */
{ const c = kat.czesci.kolo, p = K.domyslne(c), r = zbuduj(W3, K.bryla(kat, c, p), K.zaczepy(kat, c, p), K.goraDruku(c)), d = doDruku(r.calosc, K.goraDruku(c));
  ok(Math.abs(d.sz - 16) < 0.5 && Math.abs(d.sx - d.sy) < 1, 'koło leży na boku: wysokość ' + d.sz.toFixed(1) + ' mm');
  let minz = Infinity; for (let i = 2; i < d.v.length; i += 3) minz = Math.min(minz, d.v[i]);
  ok(Math.abs(minz) < 1e-4, 'część stoi na stole (z = 0)');
  const szt = [...Array.from({ length: 30 }, () => ({ sx: 60, sy: 60, sz: 16 })), { sx: 40, sy: 150, sz: 10 }, { sx: 300, sy: 20, sz: 10 }];
  const n = uloz(szt), pole = STOL - 2 * MARGINES;
  ok(n >= 3 && szt[31].zaDuza && !szt[0].zaDuza, 'za duża część oznaczona, reszta na kilku płytach (' + n + ')');
  ok(szt.filter(s => !s.zaDuza).every(s => Math.abs(s.x) + s.w / 2 <= pole / 2 + 1e-6 && Math.abs(s.y) + s.h / 2 <= pole / 2 + 1e-6), 'wszystko mieści się w polu płyty');
  let nachodza = 0; for (let i = 0; i < szt.length; i++) for (let j = i + 1; j < szt.length; j++) { const a = szt[i], b = szt[j]; if (a.plyta === b.plyta && !a.zaDuza && !b.zaDuza && Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1e-6 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1e-6) nachodza++; }
  ok(nachodza === 0, 'sztuki na płycie nie nachodzą na siebie');
  ok(szt[30].obrot === 90 && szt[30].w === 150, 'wysoka sztuka obrócona dłuższym bokiem wzdłuż X');
  const cz = [{ nazwa: 'Koło', druk: d, sztuki: [{ plyta: 0, x: 0, y: 0, obrot: 0 }] }], z = mf3(cz, 0);
  ok(z.length > 1000 && z[0] === 0x50 && z[1] === 0x4b, '3MF jest archiwum ZIP');
  const s3 = stl(d); ok(s3.length === 84 + new DataView(s3.buffer, s3.byteOffset).getUint32(80, true) * 50, 'STL ma tyle trójkątów, ile zapowiada'); }
for (const [n, r] of [['próbka', probka(W3)], ['kołek', lacznik(W3, 'kolek-tarcie', {})], ['oś', lacznik(W3, 'os', { dlugosc: 6 })]]) ok(!r.blad && r.objetosc > 0, 'bryła do druku: ' + n);

/* --- zgłoszenie Michała 3.12.2026: części idą za zmianą wymiarów rodzica, koła da się przenieść --- */
{ const czysty = (mm, e) => !mm.uklad().get(e.id).ostrzezenia.length && !mm.uwagi().has(e.id);
  const poz = e => +/^poz:(-?\d+)$/.exec(e.zaczepRodzica)[1];
  const mz = new Model(kat), h = mz.dodaj('kadlub'), ka = mz.dodaj('kolo', mz.miejsca('kolo').find(x => x.z.id === 'bok:0')), kb = mz.el(ka.para), oz = mz.el(ka.rodzic);
  const kt = mz.dodaj('kolo', mz.miejsca('kolo').find(x => x.z.id === 'bok:9')), ot = mz.el(kt.rodzic);
  mz.ustawParametr(h, 'sz', 9);
  ok(poz(ka) === 11 && poz(kb) === -11 && oz.parametry.dlugosc === 16, 'po poszerzeniu kadłuba koła odsuwają się na jego boki, a oś się wydłuża: ' + poz(ka) + ', ' + oz.parametry.dlugosc);
  ok(czysty(mz, ka) && czysty(mz, kb) && czysty(mz, h), 'po poszerzeniu kadłuba koła w nic nie wchodzą');
  mz.ustawParametr(h, 'sz', 4);
  ok(poz(ka) === 6 && poz(kb) === -6 && oz.parametry.dlugosc === 8, 'po zwężeniu kadłuba koła wracają do jego boków: ' + poz(ka) + ', ' + oz.parametry.dlugosc);
  mz.ustawParametr(h, 'sz', 6); mz.ustawParametr(ka, 'szer', 4);
  ok(poz(ka) === 10 && poz(kb) === -10 && oz.parametry.dlugosc === 16 && czysty(mz, ka) && czysty(mz, kb), 'szersze koło rośnie na zewnątrz, nie w kadłub: ' + poz(ka) + ', ' + oz.parametry.dlugosc);
  mz.ustawParametr(ka, 'szer', 2);
  ok(poz(ka) === 8 && oz.parametry.dlugosc === 10, 'węższe koło wraca do boku kadłuba');
  mz.ustawParametr(h, 'dl', 14);
  ok(oz.zaczepRodzica === 'bok:0' && ot.zaczepRodzica === 'bok:13', 'po wydłużeniu kadłuba tylne koła zostają na jego końcu: ' + ot.zaczepRodzica);
  mz.ustawParametr(h, 'dl', 9);
  ok(oz.zaczepRodzica === 'bok:0' && ot.zaczepRodzica === 'bok:8' && czysty(mz, kt), 'po skróceniu też: ' + ot.zaczepRodzica);
  // części na górze: przy krawędzi zostają przy krawędzi, na środku — na środku (bez dryfu przy suwaku)
  const mg = new Model(kat), hg = mg.dodaj('kadlub'), a1 = mg.dodaj('antena', mg.miejsca('antena').find(x => x.z.id === 'gora:8:5')), a2 = mg.dodaj('antena', mg.miejsca('antena').find(x => x.z.id === 'gora:0:0'));
  const a3 = mg.dodaj('antena', mg.miejsca('antena').find(x => x.z.id === 'gora:4:2'));
  for (const s of [7, 8, 9, 10, 11, 12]) mg.ustawParametr(hg, 'sz', s);
  ok(a1.zaczepRodzica === 'gora:8:11' && a2.zaczepRodzica === 'gora:0:0', 'części przy krawędziach zostają przy krawędziach: ' + a1.zaczepRodzica + ', ' + a2.zaczepRodzica);
  ok(a3.zaczepRodzica === 'gora:4:5' || a3.zaczepRodzica === 'gora:4:6', 'część ze środka zostaje na środku: ' + a3.zaczepRodzica);
  for (const s of [11, 10, 9, 8, 7, 6]) mg.ustawParametr(hg, 'sz', s);
  ok(a1.zaczepRodzica === 'gora:8:5' && a2.zaczepRodzica === 'gora:0:0' && a3.zaczepRodzica === 'gora:4:2', 'i wracają dokładnie na swoje miejsca po zwężeniu: ' + a3.zaczepRodzica);
  // przypadki z recenzji: suwak tam i z powrotem nie przestawia części, dwie osie nie lądują w jednym otworze
  { const md = new Model(kat), hd = md.dodaj('kadlub'), w1 = md.dodaj('wiezyczka', md.miejsca('wiezyczka').find(x => x.z.id === 'gora:4:3')), w2 = md.dodaj('wiezyczka', md.miejsca('wiezyczka').find(x => x.z.id === 'gora:8:1'));
    for (const v of [7, 6, 5, 4, 3, 4, 5, 6]) md.ustawParametr(hd, 'sz', v);
    for (const v of [9, 8, 6, 5, 4, 10]) md.ustawParametr(hd, 'dl', v);
    ok(w1.zaczepRodzica === 'gora:4:3' && w2.zaczepRodzica === 'gora:8:1', 'suwak tam i z powrotem: części wracają na miejsce (' + w1.zaczepRodzica + ', ' + w2.zaczepRodzica + ')');
    const m3 = new Model(kat), h3 = m3.dodaj('kadlub'), osie = ['bok:0', 'bok:3', 'bok:9'].map(z => m3.el(m3.dodaj('kolo', m3.miejsca('kolo').find(x => x.z.id === z)).rodzic));
    let razem = false;
    for (const v of [9, 8, 7, 6, 5, 4, 5, 6, 7, 8, 9, 10]) { m3.ustawParametr(h3, 'dl', v); const z = osie.map(o => o.zaczepRodzica); if (new Set(z).size < 3) razem = true; }
    ok(!razem, 'trzy osie na skracanym kadłubie nigdy nie stoją w jednym otworze');
    ok(osie.map(o => o.zaczepRodzica).join() === 'bok:0,bok:3,bok:9', 'i po wydłużeniu wracają na swoje miejsca: ' + osie.map(o => o.zaczepRodzica));
    // ręcznie wydłużona oś zostaje, gdy zmienia się wymiar bez związku z osią
    const m5 = new Model(kat), h5 = m5.dodaj('kadlub'), k5 = m5.dodaj('kolo', m5.miejsca('kolo')[0]), o5 = m5.el(k5.rodzic);
    m5.ustawParametr(o5, 'dlugosc', 16); m5.ustawParametr(k5, 'srednica', 72); m5.ustawParametr(h5, 'dl', 12);
    ok(o5.parametry.dlugosc === 16, 'ręcznie wydłużona oś zostaje przy zmianie średnicy koła i długości kadłuba');
    ok(m5.miejscaDla(k5).some(x => x.el === o5) && m5.miejscaDla(k5).some(x => x.el === h5), 'koło z pary: do wyboru inne otwory (cała oś) i miejsca na osi (jedno koło)'); }
  ok([a1, a2, a3].every(a => czysty(mg, a)) && mg.elementy.filter(e => e.nalezy != null).length === 6, 'kołki idą za częściami');
  mg.ustawParametr(hg, 'wys', 4);
  ok(Math.abs(punkt(mg.uklad().get(a1.id).m, [0, 0, 0])[2] - 80) < 2, 'po podwyższeniu kadłuba części stoją na nowej górze');
  // przenoszenie: para kół idzie razem z osią do innego otworu
  const mp = new Model(kat), hp = mp.dodaj('kadlub'), kp = mp.dodaj('kolo', mp.miejsca('kolo').find(x => x.z.id === 'bok:0')), op = mp.el(kp.rodzic);
  const gdzie = mp.miejscaDla(kp).filter(x => x.el.typ !== 'os');
  ok(gdzie.length === 7 && gdzie.every(x => x.el === hp && x.z.przelotowy) && !gdzie.some(x => x.z.id === 'bok:0'), 'koło z osią można przenieść do każdego wolnego otworu: ' + gdzie.length);
  ok(mp.przenies(kp, gdzie.find(x => x.z.id === 'bok:8')) && op.zaczepRodzica === 'bok:8' && kp.rodzic === op.id && mp.el(kp.para).rodzic === op.id && mp.elementy.length === 4, 'przeniesienie koła przenosi oś z obydwoma kołami');
  ok(mp.miejsca('kolo').some(x => x.z.id === 'bok:0') && czysty(mp, kp), 'stary otwór jest znowu wolny');
  // węższy kadłub na kadłubie: przeniesione koła dopasowują się do jego szerokości
  const h2 = mp.dodaj('kadlub', mp.miejsca('kadlub').find(x => x.z.id === 'gora:4:2'), { dl: 6, sz: 3, wys: 2 });
  const cel2 = mp.miejscaDla(kp).find(x => x.el === h2);
  ok(!!cel2 && mp.przenies(kp, cel2) && poz(kp) === 5 && op.parametry.dlugosc === 7, 'koła przeniesione do węższej części stają przy jej bokach: ' + poz(kp) + ', ' + op.parametry.dlugosc);
  // zwykła oś z zębatką też trzyma się boku
  const mo = new Model(kat), ho = mo.dodaj('kadlub'), oo = mo.dodaj('os', mo.miejsca('os').find(x => x.z.id === 'bok:1'), { dlugosc: 12 }), zo = mo.dodaj('zebatka', mo.miejsca('zebatka').find(x => x.el === oo && x.z.k > 0));
  const k0 = poz(zo); mo.ustawParametr(ho, 'sz', 8);
  ok(poz(zo) === k0 + 2 && oo.parametry.dlugosc === 12, 'zębatka na zwykłej osi odsuwa się z bokiem kadłuba, oś zostaje: ' + k0 + ' → ' + poz(zo)); }

console.log(zle ? `Nie przeszło: ${zle} z ${ile}.` : `W porządku: ${ile} sprawdzianów.`);
process.exitCode = zle ? 1 : 0;

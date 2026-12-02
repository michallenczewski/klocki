// Sprawdziany katalogu i składania (bez okna): node scripts/sprawdzian-katalog.mjs
// Każdy zgłoszony błąd najpierw dopisujemy tu jako przypadek, potem go naprawiamy.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../renderer/katalog.js';
import { Model } from '../renderer/model.js';
import { punkt } from '../renderer/macierze.js';
import { zbuduj, manifold } from '../renderer/bryly.js';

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
// zmiana wymiaru rodzica: element zostaje, program tylko ostrzega
m.ustawParametr(k1, 'dl', 4);
ok(m.uklad().get(k2.id).ostrzezenia.length > 0, 'krótszy kadłub: ostrzeżenie zamiast błędu');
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
  ok(m4.miejsca('kadlub').every(x => x.el.id !== a.id), 'otwory pod drugim kadłubem nie są wolne');
  const kk = m4.dodaj('kolo', m4.miejsca('kolo').find(x => x.el.id === a.id && x.z.id === 'bok:9'));
  m4.ustawParametr(a, 'dl', 4);
  ok(m4.uklad().get(kk.id).ostrzezenia.length > 0, 'ostrzeżenie osi widać na kole'); }

console.log(zle ? `Nie przeszło: ${zle} z ${ile}.` : `W porządku: ${ile} sprawdzianów.`);
process.exitCode = zle ? 1 : 0;

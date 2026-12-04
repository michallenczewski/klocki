// Sprawdziany katalogu i składania (bez okna): node scripts/sprawdzian-katalog.mjs
// Każdy zgłoszony błąd najpierw dopisujemy tu jako przypadek, potem go naprawiamy.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as K from '../renderer/katalog.js';
import { Model, WERSJA } from '../renderer/model.js';
import { punkt } from '../renderer/macierze.js';
import { zbuduj, lacznik, probka, manifold } from '../renderer/bryly.js';
import { Mechanika } from '../renderer/mechanika.js';
import { losuj, jedzie, napedy, silnikBezRoboty } from '../renderer/losuj.js';
import { Jazda, TORY, odcinek } from '../renderer/jazda.js';
import { wykonaj } from '../renderer/budowa.js';
import { budowa, MODELE } from '../renderer/maszyny.js';
// maszyna z obiema odmianami napędu w pliku (silnik + korba w schowku) — format wersji 3; gotowe modele są już „na korbę”
const zNapedem = id => { const b = budowa(kat, null, { dwaNapedy: true }); MODELE[id][1](b); new Mechanika(b.m).przelicz(); return b.m.doPliku(); };
import { nowaCzesc, zbudujModel, zbudujPojazd, NOWE_NA_POJAZD, wyjmijJson, systemCzesci, systemModelu, ratujModel, probaModelu } from '../renderer/claude.js';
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
    ok(c.pozaRastrem === true || z.every(x => x.p.every(v => Math.abs(v / 10 - Math.round(v / 10)) < 1e-9)), opis + ': zaczepy w rastrze');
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
      const maOtwory = K.zaczepy(kat, c, p).some(z => z.typ === 'okragly' || z.typ === 'krzyzowy');
      ok(r.objetosc > 0 && (maOtwory ? r.objetosc < bez.objetosc : true), opis + ': otwory są wycięte');
      ok(r.objetosc > 0.25 * bez.objetosc, opis + ': otwory nie zjadły części');
    } catch (e) { ok(false, opis + ': ' + e.message); }
  }
}

/* --- próba części od Claude'a (renderer/proba-czesci.js): nasze części przechodzą, zepsute nie --- */
{ const { probaCzesci } = await import('../renderer/proba-czesci.js'), { przeciecie } = await import('../renderer/bryly.js');
  const policz = async (pr, z, g) => { try { return zbuduj(W3, pr, z, g); } catch (e) { return { blad: e.message }; } }, przetnij = async (a, b) => przeciecie(W3, a, b);
  const jako = (id, zmien) => { const c = JSON.parse(JSON.stringify(kat.czesci[id])); c.id = 'claude-' + id; delete c.pochodzenie; if (zmien) zmien(c); const w = K.sprawdzPrzepis(kat, c); return w.czesc ? w : { bledy: w.bledy }; };
  for (const id of ['antena', 'pletwa', 'zebatka', 'zderzak', 'skrzydla']) { const w = jako(id); if (!w.czesc) { ok(false, 'przepis „' + id + '” jako część od Claude\'a: ' + w.bledy.join('; ')); continue; }
    const bl = await probaCzesci(kat, w.czesc, { policz, przetnij }); ok(!bl.length, 'część z katalogu „' + id + '” przechodzi próbę części od Claude\'a: ' + bl.slice(0, 2).join(' | ')); }
  const zle = async (opis, id, zmien, szukaj) => { const w = jako(id, zmien); const bl = w.czesc ? await probaCzesci(kat, w.czesc, { policz, przetnij }) : w.bledy; ok(bl.some(t => szukaj.test(t)), 'próba odrzuca: ' + opis + ' — ' + (bl[0] || 'brak błędu')); };
  await zle('zębatka z za dużymi zębami (wchodzą w zęby LEGO)', 'zebatka', c => { c.zmienne = { ...c.zmienne, Rp: '(zeby + 3)*1.25' }; }, /Zęby wchodzą|nie zazębia/);
  await zle('zębatka z liczbą zębów, której nie da się postawić w otworach', 'zebatka', c => { const p = c.parametry.find(x => x.id === 'zeby'); p.wartosci = [12, 20]; p.min = 12; p.max = 20; p.domyslnie = 12; }, /podzielną przez 8|nie zazębi/);
  await zle('zaczep poza rastrem', 'antena', c => { c.zaczepy[0].p = [3, 0, 0]; }, /rastrem|przypiąć/); }

/* --- zgłoszenie 3.12.2026: po skróceniu szprychy (belka przypięta w środku do zębatki) klocek wystawał poza pojazd --- */
{ const ms = new Model(kat); ms.zPliku(JSON.parse(readFileSync(join(R, 'katalog/modele/szprychy.klocki'), 'utf8')));
  const b = ms.elementy.find(e => e.typ === 'belka' && e.rodzic != null && ms.el(e.rodzic).typ === 'zebatka'), z = ms.el(b.rodzic), sr = e => { const p = ms.pudlo(e); return p.min.map((v, i) => (v + p.max[i]) / 2); };
  const d0 = Math.hypot(...sr(b).map((v, i) => v - sr(z)[i])); ms.ustawParametr(b, 'dl', 2); const d1 = Math.hypot(...sr(b).map((v, i) => v - sr(z)[i]));
  ok(d1 <= d0 + 10 && ms.elementy.filter(e => e.nalezy === b.id).length >= 1, 'szprycha skrócona do 2 zostaje na zębatce, wokół tego samego miejsca: odległość środków ' + Math.round(d0) + ' → ' + Math.round(d1));
  const mc = new Model(kat), A = mc.dodaj('belka', null, { dl: 15 }), n = mc.dodaj('belka', mc.miejsca('belka', null, { dl: 9 }).find(x => x.el === A && x.z.id === 'otw:7' && x.strona === 1), { dl: 9 });
  const k0 = n.zaczep; mc.ustawParametr(n, 'dl', 5); ok(n.zaczep === k0 && k0 === 'otw:0', 'belka przypięta końcem zostaje przypięta końcem po skróceniu: ' + k0 + ' → ' + n.zaczep); }

/* --- zgłoszenie 3.12.2026: model od Claude'a miał zablokowane koła — próba modelu (claude.js probaModelu) --- */
{ const { probaModelu } = await import('../renderer/claude.js');
  const zle = []; for (const g of kat.modele) { const mm = new Model(kat); mm.zPliku(JSON.parse(readFileSync(join(R, 'katalog/modele/' + g.id + '.klocki'), 'utf8'))); if (probaModelu(mm).length) zle.push(g.id); }
  ok(!zle.length, 'gotowe maszyny przechodzą próbę modelu od Claude\'a: ' + zle.join(', ')); }

/* --- zgłoszenie 3.12.2026: dwie zębatki koronowe obok siebie wchodziły w siebie, a program nie ostrzegał --- */
{ const m = new Model(kat), b = m.dodaj('belka', null, { dl: 9 }), os = z => m.dodaj('os', m.miejsca('os').find(x => x.el === b && x.z.id === z), { dlugosc: 6 });
  const na = (o, t) => m.dodaj(t, m.miejsca(t).filter(x => x.el === o).sort((p, q) => Math.abs(p.z.k - 4) - Math.abs(q.z.k - 4))[0]);
  const k1 = na(os('otw:2'), 'zebatka-koronowa'), k2 = na(os('otw:4'), 'zebatka-koronowa');
  ok(m.uwagi().has(k1.id) && m.uwagi().has(k2.id), 'dwie zębatki koronowe na sąsiednich osiach, w jednej płaszczyźnie, dostają ostrzeżenie'); }

/* --- pasy (wersja 4): łańcuch między zębatkami, gumka między kołami pasowymi, lina na bębnie --- */
{ const m = new Model(kat), b = m.dodaj('belka', null, { dl: 15 }), os = z => m.dodaj('os', m.miejsca('os').find(x => x.el === b && x.z.id === z), { dlugosc: 4 });
  const na = (o, t, par) => m.dodaj(t, m.miejsca(t, null, par).filter(x => x.el === o).sort((p, q) => Math.abs(p.z.k - 2) - Math.abs(q.z.k - 2))[0], par);
  const o1 = os('otw:1'), o2 = os('otw:9'), z1 = na(o1, 'zebatka', { zeby: 8 }), z2 = na(o2, 'zebatka', { zeby: 24 });
  ok(m.pasPasuje('lancuch', z1, z2) && !m.pasPasuje('gumka', z1, z2), 'łańcuch pasuje na dwie zębatki w jednej płaszczyźnie, gumka nie');
  const p = m.dodajPas('lancuch', z1, z2), me = new Mechanika(m); me.przelicz(); const w1 = me.wirnik(z1.id), w2 = me.wirnik(z2.id), k0 = o2.kat || 0; me.krec(w1, 90);
  ok(!!p && w1.grupa === w2.grupa && Math.abs(((o2.kat - k0 + 540) % 360 - 180) - 30) < 1e-6, 'łańcuch: zębatka 8 obrócona o 90° obraca zębatkę 24 o 30° w tę samą stronę');
  const t = JSON.stringify(m.doPliku()), m2 = new Model(kat); m2.zPliku(JSON.parse(t)); ok(JSON.parse(t).wersja === 4 && JSON.stringify(m2.doPliku()) === t, 'łańcuch zapisuje się w pliku (wersja 4) i wraca bez zmian');
  // zgłoszone przez recenzenta 3.12.2026: pasy z pliku sprawdzane jak w oknie, pas na napędzie przeżywa przełącznik „Silnik”
  { const d = JSON.parse(t); d.pasy.push({ id: 900, rodzaj: 'gumka', a: z1.id, b: z2.id }, { id: 901, rodzaj: 'lina', a: z1.id, dl: 100, nawin: 1e6 }); const m3 = new Model(kat); m3.zPliku(d);
    ok(m3.pasy.map(x => x.rodzaj).join() === 'lancuch', 'z pliku nie wchodzi gumka na zębatkach ani lina na zwykłej zębatce: ' + m3.pasy.map(x => x.rodzaj));
    d.pasy = d.pasy.slice(0, 1); d.naped = { silnik: [o1.id], reka: [], schowek: [], spiecia: [] }; const m4 = new Model(kat); m4.zPliku(d); m4.przelaczNaped();
    const m5 = new Model(kat); m5.zPliku(JSON.parse(JSON.stringify(m4.doPliku()))); const bylo = m4.pasy.length; m5.przelaczNaped();
    ok(bylo === 0 && m5.pasy.length === 1, 'łańcuch na zdjętym napędzie czeka w schowku (także po zapisie) i wraca z nim');
    const m6 = new Model(kat); m6.zPliku(JSON.parse(t)); m6.el(z2.id).zaczepRodzica = m6.el(z2.id).zaczepRodzica === 'poz:3' ? 'poz:-3' : 'poz:3'; m6.zmiana();
    ok((m6.uwagi().get(z1.id) || []).some(x => x.startsWith('Łańcuch nie leży')), 'łańcuch, który przestał leżeć, świeci na czerwono'); }
  m.usun(z2.id); ok(m.pasy.length === 0, 'usunięcie zębatki zdejmuje łańcuch');
  if (kat.czesci['kolo-pasowe']) { const k1 = na(os('otw:3'), 'kolo-pasowe', { rozmiar: 'male' }), k2 = na(os('otw:12'), 'kolo-pasowe', { rozmiar: 'duze' }); const g = m.dodajPas('gumka', k1, k2), mg = new Mechanika(m); mg.przelicz(); ok(!!g && mg.wirnik(k1.id).grupa === mg.wirnik(k2.id).grupa, 'gumka łączy dwa koła pasowe'); }
  if (kat.czesci.beben) { const mb = new Model(kat), bb = mb.dodaj('belka', null, { dl: 9 }), ob = mb.dodaj('os', mb.miejsca('os').find(x => x.el === bb && x.z.id === 'otw:4'), { dlugosc: 6 });
    const be = mb.dodaj('beben', mb.miejsca('beben').filter(x => x.el === ob)[0]), l = mb.dodajPas('lina', be), mm = new Mechanika(mb); mm.przelicz(); const L0 = mb.dlugoscLiny(l), w = mm.wirnik(be.id);
    mm.krec(w, 180); const L1 = mb.dlugoscLiny(l); let koniec = 0; for (let i = 0; i < 200; i++) { if (!mm.krec(w, 30)) { koniec = i; break; } }
    ok(!!l && Math.abs(L1 - L0) > 5 && koniec > 0 && mb.dlugoscLiny(l) >= 12, 'lina: obrót bębna nawija linę, a kręcenie staje, zanim hak dojedzie do bębna: ' + [Math.round(L0), Math.round(L1), koniec].join(' / '));
    const dl = mb.doPliku(); dl.pasy[0].nawin = 1e6; const mc = new Model(kat); mc.zPliku(dl); ok(mc.dlugoscLiny(mc.pasy[0]) >= 12, 'lina z pliku z przesadnym nawinięciem zostaje w swoich granicach'); } }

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
  const b = m7.dodaj('belka', mj('belka', x => x.z.id === 'bok:0' && x.strona === 1));
  const pb = punkt(m7.uklad().get(b.id).m, [-60, 0, 0]);
  ok(blisko(pb, [-90, 70, 10]), 'belka przypięta pierwszym otworem do boku kadłuba, tuż przy nim: ' + pb);
  const kb = m7.elementy.filter(e => e.nalezy === b.id);
  ok(kb.length === 2 && kb.every(k => k.strona === 1), 'belka wzdłuż kadłuba: dwa kołki (pierwszy i najdalszy trafiony otwór): ' + kb.length);
  ok(!m7.miejsca('belka').some(x => x.el === h && x.z.id === 'bok:0' && x.strona === 1), 'koniec otworu z kołkiem jest zajęty');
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
{ let zleL = 0, malo = 0, bezKol = 0, zMech = 0, konf = 0; const typy = new Set();
  for (let z = 1; z <= 60; z++) {
    const mL = new Model(kat); mL.zPliku(losuj(kat, z));
    const czyste = [...mL.uklad().values()].every(u => !u.ostrzezenia.length) && mL.uwagi().size === 0; if (!czyste) zleL++;
    const mechL = new Mechanika(mL); mechL.przelicz(); if (mechL.konflikty.length) konf++; if (mechL.petle.length || mechL.zazebienia.length) zMech++;
    const cz = mL.elementy.filter(e => !mL.czesc(e).lacznik); for (const e of cz) typy.add(e.typ);
    if (cz.length < 4) malo++; if (cz.filter(e => e.typ === 'kolo').length < 2) bezKol++;
  }
  ok(zleL === 0, 'Losuj: 60 pojazdów bez kolizji i ostrzeżeń (z błędem: ' + zleL + ')');
  ok(malo === 0 && bezKol >= 20 && bezKol <= 55, 'Losuj: każda maszyna ma co najmniej cztery części; są maszyny z samych klocków Technic i pojazdy na kołach (za małych: ' + malo + ', bez kół: ' + bezKol + ')');
  ok(zMech >= 35 && konf === 0, 'Losuj: co najmniej 35 z 60 maszyn ma mechanizm (zębatki albo dźwignie), żadna się nie blokuje: ' + zMech + ', konflikty: ' + konf);
  ok(typy.size >= 15, 'Losuj używa wielu rodzajów części (' + typy.size + '): ' + [...typy].join(', '));
  ok(JSON.stringify(losuj(kat, 7)) === JSON.stringify(losuj(kat, 7)) && JSON.stringify(losuj(kat, 7)) !== JSON.stringify(losuj(kat, 3)), 'ten sam numer daje ten sam pojazd, inny numer — inny');
  ok(kat.modele.length >= 8, 'są gotowe modele, także z mechanizmami: ' + kat.modele.length);
  for (const g of kat.modele) {
    const mG = new Model(kat), w = mG.zPliku(JSON.parse(readFileSync(join(R, 'katalog/modele', g.id + '.klocki'), 'utf8')));
    ok(!w.pominiete && mG.elementy.length > 5 && [...mG.uklad().values()].every(u => !u.ostrzezenia.length) && mG.uwagi().size === 0, 'gotowy model „' + g.nazwa + '” wczytuje się czysto');
  } }

/* --- sprawdzian przepisu: wbudowane części przechodzą, zepsute i obce nie --- */
for (const [id, c] of Object.entries(kat.czesci)) {
  const w = K.sprawdzPrzepis(kat, c, true);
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
  // pojazd z dorobionymi częściami (Michał, 3.12.2026: „sam dorabia”): najwyżej NOWE_NA_POJAZD, nieudana przepada, udana trafia do modelu
  { const kolejki = { braki: [{ text: odp({ brakujace: [{ nazwa: 'Róg', opis: 'róg jak u jednorożca' }, { nazwa: 'Zepsuta', opis: 'część w dwóch kawałkach' }, { nazwa: 'Trzecia', opis: 'za dużo' }] }) }],
      czesc: [{ text: odp(rog) }, { text: odp(dziura) }, { text: odp(dziura) }, { text: odp(dziura) }], model: [] }, etapy = [];
    const planR = JSON.parse(JSON.stringify(plan)); planR.kroki[4].typ = 'rog'; kolejki.model.push({ text: odp(planR) });
    const zapytaj = async (system, messages) => { pytania.push({ system, messages }); return (/czego charakterystycznego/.test(system) ? kolejki.braki : system === systemCzesci(kat) || /FORMAT PRZEPISU CZĘŚCI/.test(system) ? kolejki.czesc : kolejki.model).shift() || { error: 'api' }; };
    const r5 = await zbudujPojazd(kat, 'jednorożec z rogiem', { zapytaj, policzBryle: policz, etap: (e, d) => etapy.push(e + (d && d.nazwa ? ':' + d.nazwa : '')) });
    ok(NOWE_NA_POJAZD === 2 && !r5.blad && r5.bledy.length === 0 && r5.nowe.map(c => c.id).join() === 'rog' && r5.nieudane.join() === 'Zepsuta' && r5.wynik.model.elementy.some(e => e.typ === 'rog') && (r5.wynik.model.czesci || []).some(c => c.id === 'rog') && !kat.czesci.rog,
      'pojazd: Claude dorabia brakującą część, nieudana przepada, pojazd ją zawiera (i jej przepis w pliku), półka bez zmian do decyzji: ' + JSON.stringify({ nowe: r5.nowe && r5.nowe.map(c => c.id), nieudane: r5.nieudane, bledy: r5.bledy, blad: r5.blad }));
    ok(etapy.join() === 'braki,lista,czesc:Róg,czesc:Zepsuta,model', 'pojazd: etapy czekania po kolei: ' + etapy.join());
    const r6 = await zbudujPojazd(kat, 'x', { zapytaj: async () => ({ error: 'klucz' }) }); ok(r6.blad === 'klucz', 'pojazd: brak klucza wraca jako kod, bez dalszych zapytań');
    // przerwane zamówienie (zgłoszenie recenzenta 3.12.2026): po pierwszym „przerwane” nie idzie żadne płatne pytanie więcej
    let ile = 0; const kol = [{ text: odp({ brakujace: [{ nazwa: 'Róg', opis: 'róg' }, { nazwa: 'Ogon', opis: 'ogon' }] }) }];
    const r7 = await zbudujPojazd(kat, 'x', { zapytaj: async () => { ile++; return kol.shift() || { error: 'przerwane' }; }, policzBryle: policz });
    ok(r7.blad === 'przerwane' && ile === 2, 'pojazd: po przerwaniu nie ma dalszych zapytań: ' + JSON.stringify({ blad: r7.blad, ile })); }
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
  mB.dodaj('os', mjB('os', x => x.z.id === 'bok:2')); const bel = mB.dodaj('belka', mjB('belka', x => x.z.id === 'bok:0' && x.strona === 1), { dl: 3 });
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

/* --- mechanizmy: dźwignie spięte w pętlę, zębatki stożkowe, ślimak, listwa zębata --- */
{ const mj = (mm, typ, f, par) => mm.miejsca(typ, null, par).find(f);
  // czworobok przegubowy: korba 3, łącznik 7, wahacz 5 na boku kadłuba
  const m = new Model(kat), h = m.dodaj('kadlub', null, { dl: 12, wys: 3 }), mech = new Mechanika(m);
  const A = m.dodaj('belka', mj(m, 'belka', x => x.el === h && x.z.id === 'bok:1' && x.strona === 1), { dl: 3 });
  ok(!m.luzny(A) && m.elementy.filter(e => e.nalezy === A.id).length === 2, 'belka wzdłuż otworów kadłuba: dwa kołki, sztywno');
  const C = m.dodaj('belka', mj(m, 'belka', x => x.el === h && x.z.id === 'bok:8' && x.strona === 1), { dl: 5 });
  m.ustawLuz(A, true); m.ustawLuz(C, true);
  ok(m.elementy.filter(e => e.nalezy === A.id).map(e => e.typ).join() === 'kolek-bez-tarcia', '„Obraca się”: jeden kołek bez tarcia');
  const B = m.dodaj('belka', mj(m, 'belka', x => x.el === A && x.z.id === 'otw:2' && x.strona === 1), { dl: 7 });
  ok(m.luzny(B), 'belka przypięta jednym otworem obraca się od razu');
  mech.przelicz(); ok(mech.wirniki.size === 3 && mech.petle.length === 0, 'trzy luźne belki to trzy ruchome części');
  const kb = m.otworyDoSpiecia(B).find(x => x.z.id === 'otw:6' && x.strona === -1), kc = m.celeSpiecia(B).find(x => x.el === C && x.z.id === 'otw:4' && x.strona === 1);
  ok(!!kb && !!kc && !m.otworyDoSpiecia(B).some(x => x.z.id === 'otw:0' && x.strona === -1), 'wolne otwory do spięcia: koniec łącznika i koniec wahacza');
  const s = m.spnij(kb, kc); mech.przelicz();
  ok(mech.petle.length === 1 && !mech.konflikty.length && mech.blad(mech.petle[0]) < 0.05, 'spięcie domyka pętlę: ' + mech.blad(mech.petle[0]).toFixed(4));
  const wA = mech.wirnik(A.id); let kroki = 0, blad = 0, cmin = 999, cmax = -999;
  for (let i = 0; i < 72; i++) { if (mech.krec(wA, 5)) kroki++; blad = Math.max(blad, mech.blad(mech.petle[0])); const c = (C.kat + 180) % 360; cmin = Math.min(cmin, c); cmax = Math.max(cmax, c); }
  ok(kroki === 72 && blad < 0.05, 'korba robi pełny obrót, pętla się trzyma (błąd ' + blad.toFixed(4) + ')');
  ok(cmax - cmin > 30 && cmax - cmin < 120, 'wahacz chodzi tam i z powrotem: ' + (cmax - cmin).toFixed(1) + '°');
  ok(mech.przelozenia(wA).filter(x => x.razem).length === 2, 'panel: łącznik i wahacz ruszają się razem z korbą');
  // wahaczem nie da się zrobić pełnego obrotu — mechanizm dochodzi do końca i staje
  const wC = mech.wirnik(C.id); let stanal = false; for (let i = 0; i < 80 && !stanal; i++) if (!mech.krec(wC, 5)) stanal = true;
  ok(stanal && mech.blad(mech.petle[0]) < 0.05, 'wahacz dochodzi do końca ruchu i staje, pętla cała');
  // zapis i odczyt: spięcie i „obraca się” zostają
  const t = JSON.stringify(m.doPliku()), m2 = new Model(kat); m2.zPliku(JSON.parse(t));
  ok(JSON.stringify(m2.doPliku()) === t && m2.spiecia.length === 1 && m2.luzny(m2.el(A.id)), 'spięcie i luźne belki przechodzą przez plik');
  const mech2 = new Mechanika(m2); mech2.przelicz(); ok(mech2.petle.length === 1 && !mech2.konflikty.length, 'po odczycie pętla jest domknięta');
  // za krótki łącznik: spięcie świeci jako konflikt, nic się nie wykłada
  m.ustawParametr(B, 'dl', 2); mech.przelicz();
  ok(mech.konflikty.some(k => k.rodzaj === 'spiecie') && mech.krec(mech.wirnik(A.id), 5) === false, 'spięcie, które nie sięga: ostrzeżenie i blokada');
  m.ustawParametr(B, 'dl', 7); mech.przelicz(); ok(!mech.konflikty.length, 'po przywróceniu długości pętla znowu się domyka');
  m.usun(C.id); ok(m.spiecia.length === 0, 'usunięcie części usuwa jej spięcia');
  m.rozepnij(s.id); mech.przelicz(); ok(mech.petle.length === 0, 'bez spięć nie ma pętli');
  // stary plik (wersja 1) dalej się otwiera
  const m1 = new Model(kat); m1.zPliku({ format: 'klocki', wersja: 1, elementy: [{ id: 1, typ: 'kadlub', parametry: {} }, { id: 2, typ: 'os', parametry: { dlugosc: 8 }, rodzic: 1, zaczep: 'poz:0', zaczepRodzica: 'bok:0' }], polaczenia: [] });
  ok(m1.elementy.length === 2 && m1.wysun(m1.el(2)) === 0 && m1.doPliku().wersja === WERSJA, 'plik w wersji 1 otwiera się w nowym programie');
  // wersja 3: napęd ręczny i silnikowy zapisane w pliku; zamiana tam i z powrotem nie gubi części
  { const mw = new Model(kat); mw.zPliku(zNapedem('wozek'));
    const ile = t => mw.elementy.filter(e => e.typ === t).length, n0 = mw.elementy.length, s0 = JSON.stringify(mw.doPliku());
    ok(mw.napedTeraz() === 'silnik' && ile('silnik') === 1 && ile('korba') === 0 && mw.mozePrzelaczycNaped(), 'wózek zaczyna z silnikiem, a korba czeka w schowku');
    mw.przelaczNaped(); ok(mw.napedTeraz() === 'reka' && ile('silnik') === 0 && ile('korba') === 1 && mw.uwagi().size === 0, 'po przełączeniu wózek ma korbę zamiast silnika i nic nie koliduje');
    const m2 = new Model(kat); m2.zPliku(JSON.parse(JSON.stringify(mw.doPliku()))); m2.przelaczNaped();
    ok(m2.napedTeraz() === 'silnik' && m2.elementy.length === n0 && JSON.stringify(m2.doPliku()) === s0, 'zapisany z korbą i otwarty od nowa wózek wraca do silnika bez zmian'); }
  // recenzja 3.12.2026: spięcie silnika z ramą nie gubi kołka przy zamianie napędu i zapisie
  { const mw = new Model(kat); mw.zPliku(zNapedem('wozek'));
    const sil = mw.elementy.find(e => e.typ === 'silnik'), r = mw.el(sil.rodzic), A = mw.otworyDoSpiecia(sil), B = mw.otworyDoSpiecia(r);
    let sp = null; for (const a of A) { for (const b of B) { try { sp = mw.spnij(a, b); break; } catch (e) {} } if (sp) break; }
    const kolek = () => mw.elementy.filter(e => e.spina === (sp && sp.id)).length;
    if (sp) { const k0 = kolek(); mw.przelaczNaped(); const wisi = kolek(); const m3 = new Model(kat); m3.zPliku(JSON.parse(JSON.stringify(mw.doPliku()))); m3.przelaczNaped();
      ok(k0 === 1 && wisi === 0 && m3.spiecia.some(x => x.id === sp.id) && m3.elementy.filter(e => e.spina === sp.id).length === 1, 'kołek spięcia silnika z ramą znika i wraca razem z silnikiem, także po zapisie: ' + [k0, wisi, m3.elementy.filter(e => e.spina === sp.id).length].join('/')); }
    else ok(false, 'nie udało się spiąć silnika wózka z ramą (przygotowanie sprawdzianu)'); }
  // recenzja: uszkodzony schowek napędu nie wprowadza do modelu złych spięć ani powtórzonych identyfikatorów
  { const d = zNapedem('wozek'); const id0 = d.polaczenia.length ? d.polaczenia[0].id : null;
    d.naped.spiecia = [{ id: 999001, a: 1, za: 'nie-ma', b: 1, zb: 'x' }, { id: 999002, a: 424242, za: 'otw:0', b: 1, zb: 'bok:0:0' }];
    d.naped.schowek = [...d.naped.schowek, { id: d.elementy[0].id + 0, typ: 'belka', parametry: {}, rodzic: null }];
    const mz = new Model(kat); mz.zPliku(d); mz.przelaczNaped(); const ile = new Map(); for (const e of mz.elementy) ile.set(e.id, (ile.get(e.id) || 0) + 1);
    ok(!mz.spiecia.some(x => x.id >= 999001) && [...ile.values()].every(v => v === 1), 'złe spięcia i powtórzone identyfikatory ze schowka napędu są odrzucane'); }
  // recenzja: zamiana napędu nie wyrzuca po cichu części, które nie mają gdzie wrócić
  { const mw = new Model(kat); mw.zPliku(zNapedem('wozek')); const ileS = mw.naped.schowek.length;
    const rodzic = mw.naped.schowek.map(e => e.rodzic).find(r => r != null && mw.el(r) && mw.el(r).typ === 'os');
    if (rodzic) { mw.usun(rodzic); const mozna = mw.mozePrzelaczycNaped(), przed = mw.naped.schowek.length, wynik = mw.przelaczNaped();
      ok(!mozna && !wynik && mw.naped.schowek.length === przed && przed === ileS, 'gdy korba nie ma już osi, zamiana napędu jest niedostępna i nic nie znika'); }
    else ok(true, 'schowek wózka nie wisi na osi spoza napędu'); }

  // dwa kadłuby na kadłubie, jeden obrócony: osie pod kątem prostym na tej samej wysokości
  const mb = new Model(kat), hb = mb.dodaj('kadlub', null, { dl: 14, sz: 6 }), mechb = new Mechanika(mb);
  const g1 = mb.dodaj('kadlub', mj(mb, 'kadlub', x => x.el === hb && x.z.id === 'gora:2:2'), { dl: 4, sz: 3 });
  const g2 = mb.dodaj('kadlub', mj(mb, 'kadlub', x => x.el === hb && x.z.id === 'gora:8:1'), { dl: 4, sz: 3 }); mb.obroc(g2);
  const oa = mb.dodaj('os', mj(mb, 'os', x => x.el === g1 && x.z.id === 'bok:0'), { dlugosc: 16 }), ob = mb.dodaj('os', mj(mb, 'os', x => x.el === g2 && x.z.id === 'bok:0'), { dlugosc: 16 });
  mechb.przelicz();
  const wa = mechb.wirniki.get(oa.id), wb = mechb.wirniki.get(ob.id);
  ok(Math.abs(wa.os[0] * wb.os[0] + wa.os[1] * wb.os[1] + wa.os[2] * wb.os[2]) < 1e-9, 'osie w obróconym kadłubie są prostopadłe');
  // szukamy miejsc, w których dwie zębatki podwójnie stożkowe 12 i 20 się zazębiają
  let trafione = null;
  for (const ka of mb.wolneNaOsi(oa, 1)) { for (const kb2 of mb.wolneNaOsi(ob, 1)) {
    const za = mb.dodaj('zebatka-podwojna', { el: oa, z: mb.zaczep(oa, 'poz:' + ka) }, { zeby: 12 }), zb = mb.dodaj('zebatka-podwojna', { el: ob, z: mb.zaczep(ob, 'poz:' + kb2) }, { zeby: 20 });
    mechb.przelicz();
    if (mechb.zazebienia.some(z => z.rodzaj === 'stozkowe')) { trafione = [ka, kb2, za, zb]; break; }
    mb.usun(za.id); mb.usun(zb.id);
  } if (trafione) break; }
  ok(!!trafione, 'zębatki stożkowe 12 i 20 zazębiają się pod kątem prostym: ' + (trafione && trafione.slice(0, 2)));
  if (trafione) {
    const q = mechb.przelozenia(mechb.wirniki.get(oa.id)).find(x => x.w.id === ob.id);
    ok(q && Math.abs(Math.abs(mechb.wirniki.get(ob.id).k / mechb.wirniki.get(oa.id).k) - 12 / 20) < 1e-9, 'przełożenie 12 → 20: druga oś kręci się 0,6 raza');
    const k0 = ob.kat; ok(mechb.krec(mechb.wirniki.get(oa.id), 100) && Math.abs(Math.abs(zawin360(ob.kat - k0)) - 60) < 1e-6, '100° pierwszej osi to 60° drugiej');
  }

  // ślimak na dolnej osi i zębatka 24 na osi dwa moduły wyżej (osie skośne): kadłub na kadłubie daje wyższą oś
  const ms = new Model(kat), hs = ms.dodaj('kadlub', null, { dl: 14, sz: 6 }), mechs = new Mechanika(ms);
  const p0 = ms.dodaj('kadlub', mj(ms, 'kadlub', x => x.el === hs && x.z.id === 'gora:2:2'), { dl: 4, sz: 3 }), p1 = ms.dodaj('kadlub', mj(ms, 'kadlub', x => x.el === p0 && x.z.grupa === 'gora'), { dl: 4, sz: 3 });
  const gs = ms.dodaj('kadlub', mj(ms, 'kadlub', x => x.el === hs && x.z.id === 'gora:8:0'), { dl: 4, sz: 3 }); ms.obroc(gs);
  const od = ms.dodaj('os', mj(ms, 'os', x => x.el === p1 && x.z.id === 'bok:0'), { dlugosc: 16 }), og = ms.dodaj('os', mj(ms, 'os', x => x.el === gs && x.z.id === 'bok:0'), { dlugosc: 32 });
  let slim = null;
  for (const ka of ms.wolneNaOsi(og, 2)) { for (const kb2 of ms.wolneNaOsi(od, 1)) {
    const za = ms.dodaj('slimak', { el: og, z: ms.zaczep(og, 'poz:' + ka) }), zb = ms.dodaj('zebatka', { el: od, z: ms.zaczep(od, 'poz:' + kb2) }, { zeby: 24 });
    mechs.przelicz();
    if (mechs.zazebienia.some(z => z.rodzaj === 'slimak')) { slim = [za, zb]; break; }
    ms.usun(za.id); ms.usun(zb.id);
  } if (slim) break; }
  ok(!!slim, 'ślimak zazębia się z zębatką 24 przy rozstawie osi 2 moduły');
  if (slim) {
    const ws = mechs.wirniki.get(og.id), wz = mechs.wirniki.get(od.id), k0 = od.kat;
    ok(mechs.krec(ws, 240) && Math.abs(Math.abs(zawin360(od.kat - k0)) - 10) < 1e-6, 'ślimak: 240° to 10° zębatki 24 (24 razy wolniej)');
    ok(mechs.zaSlimakiem(wz) && !mechs.zaSlimakiem(ws) && mechs.krec(wz, 10) === false, 'ślimak hamuje: zębatką nie da się go pokręcić');
  }

  // listwa zębata w prowadnicy na boku kadłuba, zębatka 16 na osi dwa moduły wyżej
  const ml = new Model(kat), hl = ml.dodaj('kadlub', null, { dl: 12, sz: 6 }), mechl = new Mechanika(ml);
  const gl = ml.dodaj('kadlub', mj(ml, 'kadlub', x => x.el === hl && x.z.id === 'gora:5:2'), { dl: 4, sz: 3 });
  const pr = ml.dodaj('prowadnica', mj(ml, 'prowadnica', x => x.el === hl && x.z.id === 'bok:2' && x.strona === 1), { dl: 9 });
  const li = ml.dodaj('listwa', mj(ml, 'listwa', x => x.el === pr && x.z.id === 'tor'), { dl: 7 });
  ok(!!li && li.rodzic === pr.id && ml.uklad().get(li.id).ostrzezenia.length === 0, 'listwa siada na prowadnicy');
  const ol = ml.dodaj('os', mj(ml, 'os', x => x.el === gl && x.z.id === 'bok:0'), { dlugosc: 12 });
  let zl = null;
  for (const k of ml.wolneNaOsi(ol, 1)) { const z = ml.dodaj('zebatka', { el: ol, z: ml.zaczep(ol, 'poz:' + k) }, { zeby: 16 }); mechl.przelicz(); if (mechl.zazebienia.some(x => x.rodzaj === 'listwa')) { zl = z; break; } ml.usun(z.id); }
  ok(!!zl, 'zębatka 16 zazębia się z listwą');
  if (zl) {
    const wl = mechl.wirniki.get(ol.id), s0 = li.suw || 0;
    ok(mechl.krec(wl, 90) && Math.abs(Math.abs((li.suw || 0) - s0) - Math.PI / 2 * 20) < 1e-6, 'ćwierć obrotu zębatki 16 przesuwa listwę o 12,6 mm: ' + (((li.suw || 0) - s0) * 0.4).toFixed(2));
    let koniec = false; for (let i = 0; i < 40 && !koniec; i++) if (!mechl.krec(wl, 30)) koniec = true;
    ok(koniec && Math.abs(li.suw) <= 90.01, 'listwa dojeżdża do końca prowadnicy i staje: ' + li.suw.toFixed(1));
    const pz = mechl.przelozenia(wl).find(x => x.w.id === li.id); ok(pz && Math.abs(pz.mm - 16 * Math.PI) < 1e-6, 'panel: ' + (pz && pz.mm.toFixed(1)) + ' mm na obrót');
  } }

/* --- gotowe modele z mechanizmami: nic się nie blokuje, korba robi pełny obrót, pętle się trzymają --- */
for (const g of kat.modele) {
  const mm = new Model(kat); mm.zPliku(JSON.parse(readFileSync(join(R, 'katalog/modele/' + g.id + '.klocki'), 'utf8')));
  const mech = new Mechanika(mm); mech.przelicz();
  ok(mech.konflikty.length === 0, 'gotowy model „' + g.nazwa + '”: mechanizm bez konfliktów');
  // napęd: korba, oś silnika albo wirnik poruszający najwięcej części (tylko maszyny z pętlami albo zębatkami)
  const ws = [...mech.wirniki.values()], kr = ws.find(w => w.czlonkowie.some(id => mm.el(id).typ === 'korba')) || ws.find(w => mm.el(w.el.rodzic) && mm.czesc(mm.el(w.el.rodzic)).silnik) || (mech.petle.length ? ws.sort((a, b) => mech.zespol(b).length - mech.zespol(a).length)[0] : null); if (!kr) continue;
  // pełny obrót napędu: pętle się trzymają i w żadnym ustawieniu nic w nic nie wchodzi (także oś w belkę)
  let kroki = 0, blad = 0, kolizje = 0; for (let i = 0; i < 72; i++) { if (mech.krec(kr, 5)) kroki++; for (const p of mech.petle) blad = Math.max(blad, mech.blad(p)); if (i % 3 === 0 && mm.uwagi().size) kolizje++; }
  ok(kroki === 72 && blad < 0.05, 'gotowy model „' + g.nazwa + '”: napęd robi pełny obrót (' + kroki + '/72, błąd pętli ' + blad.toFixed(4) + ')');
  ok(kolizje === 0, 'gotowy model „' + g.nazwa + '”: w całym ruchu nic w nic nie wchodzi (ustawień z kolizją: ' + kolizje + ' z 24)');
}
{ // silnik: tłoki chodzą w przeciwne strony na całą długość skoku
  const mm = new Model(kat); mm.zPliku(JSON.parse(readFileSync(join(R, 'katalog/modele/silnik.klocki'), 'utf8')));
  const mech = new Mechanika(mm); mech.przelicz();
  const tloki = mm.elementy.filter(e => e.typ === 'tlok'), kr = mech.wirnik(mm.elementy.find(e => e.typ === 'korba').id), zakres = tloki.map(() => [1e9, -1e9]); let razem = 0;
  for (let i = 0; i < 72; i++) { mech.krec(kr, 5); tloki.forEach((t, j) => { zakres[j][0] = Math.min(zakres[j][0], t.suw || 0); zakres[j][1] = Math.max(zakres[j][1], t.suw || 0); }); razem = Math.max(razem, Math.abs((tloki[0].suw || 0) + (tloki[1].suw || 0) - (zakres[0][0] + zakres[0][1] + zakres[1][0] + zakres[1][1]) / 2)); }
  ok(tloki.length === 2 && zakres.every(z => Math.abs(z[1] - z[0] - 40) < 0.5), 'silnik: skok każdego tłoka to dwa ramiona korby (16 mm): ' + zakres.map(z => (z[1] - z[0]).toFixed(1)));
  ok(mech.wirniki.size === 6 && mech.petle.length === 2, 'silnik: oś korb, oś podpierająca ściany, dwa korbowody i dwa tłoki w dwóch pętlach'); }

/* --- zgłoszenie Michała 3.12.2026: pojazd na czterech kołach — kręcą się wszystkie --- */
{ const mm = new Model(kat), h = mm.dodaj('kadlub'), k1 = mm.dodaj('kolo', mm.miejsca('kolo').find(x => x.z.id === 'bok:0'), { srednica: 56 }), k2 = mm.dodaj('kolo', mm.miejsca('kolo').find(x => x.z.id === 'bok:9'), { srednica: 56 });
  const mech = new Mechanika(mm); mech.przelicz();
  const o1 = mm.el(k1.rodzic), o2 = mm.el(k2.rodzic), w1 = mech.wirnik(k1.id);
  ok(mech.grupa(w1).length === 2 && !mech.konflikty.length, 'dwie osie z kołami tworzą jedną grupę (jazda)');
  mech.krec(w1, 90); ok(Math.abs(o1.kat - 90) < 1e-9 && Math.abs(o2.kat - 90) < 1e-9, 'obrót przednich kół obraca tylne tak samo: ' + o2.kat);
  mm.ustawParametr(k2, 'srednica', 96); mech.przelicz(); const p0 = o2.kat; mech.krec(mech.wirnik(k1.id), 96);
  ok(Math.abs(o2.kat - p0 - 56) < 1e-6, 'większe koła kręcą się wolniej (ta sama droga): ' + (o2.kat - p0)); }

/* --- zgłoszenie Michała 3.12.2026: przesuwanie o jeden otwór — sąsiedni otwór jest wolny dla przenoszonej części --- */
{ const mm = new Model(kat), h = mm.dodaj('kadlub'), a = mm.dodaj('antena', mm.miejsca('antena').find(x => x.z.id === 'gora:4:2'));
  const gdzie = mm.miejscaDla(a).map(x => x.z.id);
  ok(gdzie.includes('gora:5:2') && gdzie.includes('gora:3:2') && gdzie.includes('gora:4:3') && gdzie.includes('gora:4:1'), 'część na dwóch kołkach może przejść o jeden otwór w każdą stronę');
  ok(!mm.miejsca('antena').some(x => x.z.id === 'gora:5:2'), 'dla innej części te otwory są nadal zajęte');
  mm.przenies(a, mm.miejscaDla(a).find(x => x.z.id === 'gora:5:2'));
  ok(a.zaczepRodzica === 'gora:5:2' && mm.uklad().get(a.id).ostrzezenia.length === 0 && mm.elementy.filter(e => e.nalezy === a.id).length === 2, 'po przesunięciu o otwór część stoi na dwóch kołkach'); }

/* --- przypadki z recenzji mechanizmów 3.12.2026 --- */
{ const wczytaj = id => { const mm = new Model(kat); mm.zPliku(zNapedem(id)); return mm; };
  // usunięcie kołka spięcia usuwa spięcie
  const m1 = wczytaj('machacz'), kolek = m1.elementy.find(e => e.spina != null), ile = m1.spiecia.length; m1.usun(kolek.id);
  ok(m1.spiecia.length === ile - 1 && m1.elementy.filter(e => e.spina != null).length === ile - 1, 'usunięcie kołka spięcia usuwa też spięcie');
  // nieudane spięcie niczego nie przestawia
  const m2 = wczytaj('machacz'), mech2 = new Mechanika(m2); mech2.przelicz(); const katy = () => m2.elementy.map(e => Math.round((e.kat || 0) * 1000)).join();
  const belki = m2.elementy.filter(e => e.typ === 'belka'); let zmienione = 0, proby = 0;
  for (const a of belki) for (const A of m2.otworyDoSpiecia(a).slice(0, 3)) for (const B of m2.celeSpiecia(a).slice(0, 4)) {
    const przed = katy(), sp = m2.spnij(A, B); mech2.przelicz();
    if (mech2.konflikty.some(k => k.rodzaj === 'spiecie')) { proby++; m2.rozepnij(sp.id); mech2.przelicz(); if (katy() !== przed) zmienione++; } else { m2.rozepnij(sp.id); mech2.przelicz(); }
  }
  ok(proby > 3 && zmienione === 0, 'nieudane spięcie zostawia części tam, gdzie stały (prób: ' + proby + ', przestawionych: ' + zmienione + ')');
  // tłok poza skokiem wraca na koniec prowadnicy i nie blokuje reszty
  const m3 = wczytaj('silnik'), mech3 = new Mechanika(m3); mech3.przelicz();
  const cyl = m3.elementy.find(e => e.typ === 'cylinder'), tl = m3.elementy.find(e => e.typ === 'tlok' && e.rodzic === cyl.id); tl.suw = 500; m3.zmiana(); mech3.przelicz();
  ok(Math.abs(tl.suw) <= 30.01, 'suwak z pliku poza skokiem wraca na koniec prowadnicy: ' + tl.suw);
  // suw i kat z pliku nie przestawiają części sztywnej
  const m4 = wczytaj('koparka'), komin = m4.elementy.find(e => e.typ === 'komin'), p0 = punkt(m4.uklad().get(komin.id).m, [0, 0, 0]); komin.suw = 2000; komin.kat = 33; m4.zmiana();
  ok(blisko(punkt(m4.uklad().get(komin.id).m, [0, 0, 0]), p0), 'suw i kat nie działają na część przypiętą na sztywno');
  // spięcie dwóch nieruchomych części, których otwory się nie spotykają, jest konfliktem
  const m5 = new Model(kat), h5 = m5.dodaj('kadlub', null, { dl: 12, sz: 5 }), a5 = m5.dodaj('kadlub', m5.miejsca('kadlub').find(x => x.z.id === 'gora:1:1'), { dl: 3, sz: 3 }), b5 = m5.dodaj('kadlub', m5.miejsca('kadlub').find(x => x.z.id === 'gora:8:1'), { dl: 3, sz: 3 });
  m5.spnij(m5.otworyDoSpiecia(a5).find(x => x.z.id === 'gora:0:0'), m5.otworyDoSpiecia(b5).find(x => x.z.id === 'gora:0:0')); const mech5 = new Mechanika(m5); mech5.przelicz();
  ok(mech5.konflikty.some(k => k.rodzaj === 'spiecie'), 'spięcie dwóch sztywnych części daleko od siebie jest konfliktem');
  // id spoza zakresu w pliku jest pomijane
  const m6 = new Model(kat), w6 = m6.zPliku({ format: 'klocki', wersja: 2, elementy: [{ id: 1, typ: 'kadlub', parametry: {} }, { id: 9007199254740991, typ: 'belka', parametry: {} }], polaczenia: [] });
  ok(w6.pominiete === 1 && m6.nowy('belka').id === 2, 'ogromne id w pliku nie psuje numeracji');
  // druga ściana: belka na osi „na sztywno” nie obraca się i nie jest ruchomą częścią
  const m7 = new Model(kat), a7 = m7.dodaj('belka', null, { dl: 7 }), o7 = m7.dodaj('os', m7.miejsca('os').find(x => x.el === a7 && x.z.id === 'otw:1'), { dlugosc: 6 });
  const b7 = m7.dodaj('belka', { el: o7, z: m7.zaczep(o7, 'poz:4') }, { dl: 7 }); const mech7 = new Mechanika(m7); mech7.przelicz();
  ok(mech7.wirniki.size === 2 && m7.luzny(b7), 'belka z okrągłym otworem na osi obraca się');
  m7.ustawLuz(b7, false); mech7.przelicz(); const pb = () => punkt(m7.uklad().get(b7.id).m, [60, 0, 0]), q0 = pb(); mech7.krec(mech7.wirnik(o7.id), 77);
  ok(mech7.wirniki.size === 1 && !mech7.wirnik(b7.id) && blisko(pb(), q0), 'belka „na sztywno” na osi stoi, gdy oś się kręci (druga ściana konstrukcji)');
  // silnik: oś w wyjściu się kręci
  const m8 = new Model(kat), s8 = m8.dodaj('silnik'), o8 = m8.dodaj('os', m8.miejsca('os').find(x => x.el === s8 && x.z.id === 'wyjscie'), { dlugosc: 5 }); const mech8 = new Mechanika(m8); mech8.przelicz();
  ok(!!o8 && mech8.wirniki.size === 1 && mech8.krec(mech8.wirnik(o8.id), 30) && Math.abs(o8.kat - 30) < 1e-9, 'oś w wyjściu silnika się kręci');
  // przypinanie innym otworem: belka przesuwa się wzdłuż siebie
  const m9 = new Model(kat), h9 = m9.dodaj('kadlub'), b9 = m9.dodaj('belka', m9.miejsca('belka').find(x => x.z.id === 'bok:2' && x.strona === 1), { dl: 5 }), x0 = punkt(m9.uklad().get(b9.id).m, [0, 0, 0])[0];
  ok(m9.wlasneOtwory(b9).length === 5 && m9.zmienOtwor(b9, 1) && b9.zaczep === 'otw:1' && Math.abs(Math.abs(punkt(m9.uklad().get(b9.id).m, [0, 0, 0])[0] - x0) - 20) < 1e-6, 'przypięcie następnym otworem przesuwa belkę o moduł'); }

const kr0 = (mm, mech) => { const sil = mm.elementy.find(e => mm.czesc(e).silnik), os = sil && mm.osSilnika(sil); return os && mech.wirniki.get(os.id); };   // oś, którą kręci silnik
/* --- maszyny z klocków Technic --- */
{ const wczytaj = id => { const mm = new Model(kat); mm.zPliku(zNapedem(id)); return mm; };
  const mw = wczytaj('wieza'), mech = new Mechanika(mw); mech.przelicz();
  const os1 = mw.osSilnika(mw.elementy.find(e => e.typ === 'silnik')), wsk = mw.elementy.find(e => e.typ === 'belka-z-osia'), w1 = mech.wirnik(os1.id), w5 = mech.wirnik(wsk.id);
  ok(mech.zazebienia.length === 4 && !mech.konflikty.length && w1.grupa === w5.grupa && Math.abs(Math.abs(w1.k / w5.k) - 625) < 1e-6, 'wieża: cztery stopnie 8 → 40 dają 1:625 (' + Math.abs(w1.k / w5.k) + ')');
  ok(mech.wirniki.size === 5 && mw.elementy.filter(e => e.typ === 'belka').every(b => !mech.wirnik(b.id)), 'wieża: kręci się pięć osi, obie ściany stoją');
  const k0 = mw.el(wsk.rodzic).kat; mech.krec(w1, 625); ok(Math.abs(Math.abs(zawin360(mw.el(wsk.rodzic).kat - k0)) - 1) < 1e-6, 'wieża: 625° silnika to 1° wskazówki');
  const mc = wczytaj('czworonog'), mechc = new Mechanika(mc); mechc.przelicz();
  ok(mechc.petle.length === 4 && mechc.zazebienia.length === 4 && !mechc.konflikty.length, 'czworonóg: cztery nogi (pętle) i rząd pięciu zębatek');
  ok(mc.elementy.some(e => e.typ === 'silnik') && !mc.elementy.some(e => e.typ === 'korba') && !!kr0(mc, mechc) && mc.elementy.filter(e => e.nalezy === mc.elementy.find(x => x.typ === 'silnik').id).length === 2, 'czworonóg: napędza go silnik przypięty czołem do ściany dwoma kołkami, bez korby');
  const stopy = mc.elementy.filter(e => e.typ === 'belka' && mc.parametry(e).dl === 9), kr = kr0(mc, mechc), zak = stopy.map(() => [1e9, -1e9]);
  for (let i = 0; i < 72; i++) { mechc.krec(kr, 5); stopy.forEach((n, j) => { const x = mc.wSwiecie(n, mc.zaczep(n, 'otw:8'), 1).p[0]; zak[j][0] = Math.min(zak[j][0], x); zak[j][1] = Math.max(zak[j][1], x); }); }
  ok(stopy.every(n => mc.wSwiecie(n, mc.zaczep(n, 'otw:8'), 1).p[2] < mc.wSwiecie(n, mc.zaczep(n, 'otw:0'), 1).p[2] - 60), 'czworonóg: wszystkie stopy są pod ramą');
  ok(stopy.length === 4 && zak.every(z => z[1] - z[0] > 30), 'czworonóg: każda stopa robi krok (' + zak.map(z => Math.round((z[1] - z[0]) * 0.4) + ' mm').join(', ') + ')');
  const mp = wczytaj('pelzak'), mechp = new Mechanika(mp); mechp.przelicz();
  ok(mechp.zazebienia.length >= 2 && !mechp.konflikty.length && mp.elementy.filter(e => e.typ === 'belka-katowa').every(l => mp.elementy.filter(k => k.nalezy === l.id).length === 2 && !mp.luzny(l)), 'pełzak: łapy trzymają się zębatek dwoma kołkami, przód i tył spięte zębatką pośrednią'); }

/* --- jazda po torze: prosta fizyka w widoku z boku --- */
{ const start = (id, tor) => { const mm = new Model(kat); mm.zPliku(zNapedem(id)); const mech = new Mechanika(mm); mech.przelicz();
    const ws = [...mech.wirniki.values()], w = ws.find(x => x.czlonkowie.some(i => mm.el(i).typ === 'korba')) || ws.find(x => x.czlonkowie.some(i => mm.parami(mm.el(i).typ))) || ws[0];
    return new Jazda(mm, mech, tor, w, 300); };
  const jedz = (j, s) => { let maxKat = 0, minZ = 1e9; for (let i = 0; i < s * 60; i++) { j.krok(1 / 60); maxKat = Math.max(maxKat, Math.abs(j.s.kat)); minZ = Math.min(minZ, j.s.z); } return { maxKat, minZ }; };
  ok(Object.keys(TORY).length === 5 && Object.keys(TORY).every(t => odcinek(t, -3000, 3000).length > 0 && odcinek(t, 50000, 53000).length > 0 && odcinek(t, -3000, 3000).every(p => (p.length === 4 || (p.length === 6 && p[4] < p[5])) && p[0] < p[1] && p[2] < p[3])), 'tory: pięć (z przeszkodami po bokach), z poprawnymi prostokątami');
  const a = start('lazik', 'plasko'), zg = a.s.z; jedz(a, 0.5); ok(Math.abs(a.s.z - zg) < 12, 'maszyna staje tuż nad torem i osiada bez upadku (zgłoszenie 3.12.2026: chodzące przewracały się po spadku): ' + Math.round((zg - a.s.z) * 0.4) + ' mm');
  const z0 = a.s.z, x0 = a.s.x, ra = jedz(a, 3);
  ok(Math.abs(a.s.x - x0) > 800 && Math.abs(a.s.z - z0) < 8 && ra.maxKat < 0.2, 'łazik na płaskim jedzie prosto i się nie zapada: ' + Math.round(a.s.x * 0.4) + ' mm w 4 s');
  ok(Math.abs(Math.abs(a.s.vx) - 300 * Math.PI / 180 * 64 * 2.5 / 2) < 40, 'prędkość jazdy wynika z obrotów i średnicy kół: ' + Math.round(Math.abs(a.s.vx)));
  const b = start('lazik', 'schody'); jedz(b, 3);
  ok(Math.abs(b.s.x) > 800 && b.s.z > z0 + 90, 'łazik wjeżdża po schodach: wysokość ' + Math.round((b.s.z - z0) * 0.4) + ' mm');
  const c = start('lazik', 'szczelina'); let stanC = null; for (let i = 0; i < 2400 && !stanC; i++) stanC = c.krok(1 / 60);
  ok(stanC === 'spadla' || stanC === 'utknela', 'łazik nie przejedzie coraz szerszych dziur — wpada albo zawisa i jazda staje: ' + stanC + ' po ' + Math.round(Math.abs(c.s.x) * 0.4) + ' mm');
  const dal = start('lazik', 'plasko'); let stanM = null; for (let kl = 0; kl < 1500 && !stanM; kl++) stanM = dal.krok(1 / 60);
  ok(!stanM && Math.abs(dal.s.x) > 8000 && Math.abs(dal.s.z - z0) < 8, 'tor nie ma końca: po 25 s łazik dalej jedzie po ziemi (' + Math.round(Math.abs(dal.s.x) * 0.4 / 1000 * 10) / 10 + ' m)');
  // zgłoszone 3.12.2026: pojazd z silnikiem, który niczego nie napędza, jechał sam — silnik ma napędzać
  { const mm = new Model(kat); mm.zPliku(JSON.parse(readFileSync(join(R, 'katalog/modele/lazik.klocki'), 'utf8')));
    const mj = mm.miejsca('silnik').find(x => x.el.typ === 'kadlub'); if (mj) mm.dodaj('silnik', mj, { rozmiar: 'sredni' });
    const mech = new Mechanika(mm); mech.przelicz(); const n = napedy(mm, mech), j = new Jazda(mm, mech, 'plasko', n[0] ? n[0].w : null, n[0] ? n[0].v : 0, n.slice(1)); jedz(j, 3);
    ok(!mj || (silnikBezRoboty(mm, mech) && Math.abs(j.s.x) < 30), 'łazik z silnikiem przypiętym do nadwozia (nic nie kręci) stoi w miejscu: ' + Math.round(j.s.x)); }
  { let ozdoby = 0, razem = 0; const wszystkie = [...JSON.parse(readFileSync(join(R, 'katalog/losowe.json'), 'utf8')), ...JSON.parse(readFileSync(join(R, 'katalog/modele/spis.json'), 'utf8')).map(g => JSON.parse(readFileSync(join(R, 'katalog/modele/' + g.id + '.klocki'), 'utf8')))];
    for (const d of wszystkie) { const mm = new Model(kat); mm.zPliku(d); const mech = new Mechanika(mm); mech.przelicz(); razem++; if (silnikBezRoboty(mm, mech)) ozdoby++; }
    ok(razem > 60 && ozdoby === 0, 'w gotowych i losowanych maszynach każdy silnik coś napędza (a gdy są koła — koła): bez roboty ' + ozdoby + ' z ' + razem); }
  // zgłoszone 3.12.2026: zabawka bez silnika stoi, a popchnięta toczy się i zwalnia
  { const zb = start('lazik', 'plasko'); const kola = [...zb.mech.wirniki.values()].find(w => w.czlonkowie.some(id => zb.model.parami(zb.model.el(id).typ)));
    const j = new Jazda(zb.model, zb.mech, 'plasko', kola, 0, []); j.jakoZabawka(300 * 1.6); jedz(j, 2); const x0 = j.s.x; jedz(j, 1); const stoi = Math.abs(j.s.x - x0) < 3;
    j.popchnij(); jedz(j, 1); const v1 = Math.abs(j.s.vx), x1 = j.s.x; jedz(j, 3); const v2 = Math.abs(j.s.vx); jedz(j, 6);
    ok(stoi && Math.abs(x1 - x0) > 150 && v2 < v1 && j.stan !== 'utknela' && Math.abs(j.s.vx) < v1 / 2, 'zabawka stoi, popchnięta jedzie, zwalnia i nie jest uznana za zaciętą: ' + [Math.round(x1 - x0), Math.round(v1), Math.round(v2), Math.round(Math.abs(j.s.vx)), j.stan].join(' / ')); }
  // zgłoszone 3.12.2026: schody mają iść raz w górę, raz w dół (bez końca, ale nie coraz wyżej)
  const sch = start('lazik', 'schody'); let szMax = -Infinity, szPo = Infinity, stanS = null;
  for (let kl = 0; kl < 1200 && !stanS; kl++) { stanS = sch.krok(1 / 60); szMax = Math.max(szMax, sch.s.z); if (sch.s.z >= szMax) szPo = Infinity; else szPo = Math.min(szPo, sch.s.z); }
  ok(!stanS && szMax > z0 + 34 * 5 && szMax < z0 + 34 * 9 && szPo < z0 + 34 * 1.5 && Math.abs(sch.s.x) > 450 + 170 * 12, 'schody idą w górę, a potem w dół: szczyt ' + Math.round((szMax - z0) * 0.4) + ' mm, potem zjazd do ' + Math.round((szPo - z0) * 0.4) + ' mm, droga ' + Math.round(Math.abs(sch.s.x) * 0.4) + ' mm');
  const d = start('koparka', 'plasko'); jedz(d, 0.5); const ms = new Model(kat); ms.dodaj('kadlub'); const mechs = new Mechanika(ms); mechs.przelicz(); const stoi = new Jazda(ms, mechs, 'plasko', null, 0), zs = stoi.s.z; jedz(stoi, 2);
  ok(Number.isFinite(d.s.x) && Math.abs(stoi.s.x) < 5 && Math.abs(stoi.s.z - zs + 4) < 8, 'część bez napędu spada i stoi na torze i nie odlatuje: x ' + Math.round(stoi.s.x) + ', z ' + Math.round(stoi.s.z - zs));
  const e = start('pelzak', 'plasko'); jedz(e, 4); ok(Math.abs(e.s.x) > 200, 'pełzak pełznie na łapach: ' + Math.round(Math.abs(e.s.x) * 0.4) + ' mm w 4 s');
  const f = start('czworonog', 'plasko'); jedz(f, 6); ok(Math.abs(f.s.x) > 60 && [f.s.x, f.s.z, f.s.kat].every(Number.isFinite), 'czworonóg przestawia się na nogach: ' + Math.round(Math.abs(f.s.x) * 0.4) + ' mm w 6 s'); }

/* --- maszyny z klocków Technic: pojazd na szprychach, sześcionóg, nogi Jansena --- */
{ const wczytaj = id => { const mm = new Model(kat); mm.zPliku(zNapedem(id)); return mm; };
  // napęd maszyny: oś silnika (maszyny zaczynają z silnikiem) albo korba
  // napęd nóg: oś z korbami nóg (belka z osią); inaczej oś silnika albo korba ręczna
  const korba = (mm, mech) => [...mech.wirniki.values()].find(w => w.czlonkowie.some(id => mm.el(id).typ === 'belka-z-osia') && !mech.zablokowana(w)) || kr0(mm, mech) || [...mech.wirniki.values()].find(w => w.czlonkowie.some(id => ['korba', 'pokretlo'].includes(mm.el(id).typ)));
  const otw = (mm, e, id) => mm.wSwiecie(e, mm.zaczep(e, id)).p;
  // pełny obrót korby po 5°: ile kroków się udało, największy błąd pętli, w ilu krokach coś w coś wchodzi; co() po każdym kroku
  const obrot = (mm, mech, kr, co) => { if (typeof kr === 'function' || !kr) { co = co || kr; kr = korba(mm, mech); } let kroki = 0, blad = 0, kolizje = 0; for (let i = 0; i < 72; i++) { if (mech.krec(kr, 5)) kroki++; for (const p of mech.petle) blad = Math.max(blad, mech.blad(p)); if (mm.uwagi().size) kolizje++; if (co) co(i); } return { kroki, blad, kolizje }; };

  // pojazd na szprychach
  const ms = wczytaj('szprychy'), mechs = new Mechanika(ms); mechs.przelicz();
  const piasty = ms.elementy.filter(e => e.typ === 'zebatka' && ms.parametry(e).zeby === 40 && ms.dzieci(e.id).some(d => d.typ === 'belka')), szprychy = ms.elementy.filter(e => e.typ === 'belka' && ms.parametry(e).dl === 9);
  ok(piasty.length === 4 && szprychy.length === 8 && piasty.every(z => ms.dzieci(z.id).filter(e => e.typ === 'belka').length === 2) && szprychy.every(b => ms.elementy.filter(k => k.nalezy === b.id).length === 2 && !ms.luzny(b) && !mechs.wirnik(b.id).luzny), 'szprychy: cztery koła, w każdym dwie belki na dwóch kołkach, kręcą się z osią');
  const osieKol = [...new Set(piasty.map(z => z.rodzic))].map(id => ms.el(id)), w0 = mechs.wirnik(osieKol[0].id), w1 = mechs.wirnik(osieKol[1].id);
  ok(osieKol.length === 2 && !mechs.konflikty.length && mechs.zazebienia.length >= 4 && w0.grupa === w1.grupa && Math.abs(w0.k - w1.k) < 1e-9, 'szprychy: przednia i tylna oś kręcą się razem, w tę samą stronę');
  // końce szprych: zawsze 4 moduły od osi; szprychy jednego koła co 90°, tylne koła o 45° względem przednich
  const kat4 = b => { const a = otw(ms, b, 'otw:0'), c = otw(ms, ms.el(b.rodzic), 'piasta'); return { r: Math.hypot(a[0] - c[0], a[2] - c[2]), f: ((Math.atan2(a[2] - c[2], a[0] - c[0]) * 180 / Math.PI) % 90 + 90) % 90 }; };
  const faza = os => { const f = szprychy.filter(b => ms.el(b.rodzic).rodzic === os.id).map(b => kat4(b).f); return f.every(x => Math.min(Math.abs(x - f[0]), 90 - Math.abs(x - f[0])) < 0.01) ? f[0] : NaN; };
  let promien = true, przes = true; const rs = obrot(ms, mechs, w0, () => { if (!szprychy.every(b => Math.abs(kat4(b).r - 80) < 0.01)) promien = false; const d = Math.abs(faza(osieKol[0]) - faza(osieKol[1])); if (!(Math.abs(d - 45) < 0.01)) przes = false; });
  ok(rs.kroki === 72 && rs.kolizje === 0, 'szprychy: pełny obrót korby, szprychy przodu i tyłu się nie zahaczają (' + rs.kroki + '/72, kolizji ' + rs.kolizje + ')');
  ok(promien && przes, 'szprychy: każde koło ma cztery szprychy po 4 moduły co 90°, tylne koła są przesunięte o 45°');

  // sześcionóg
  const m6 = wczytaj('szescionog'), mech6 = new Mechanika(m6); mech6.przelicz();
  const nogi = m6.elementy.filter(e => e.typ === 'belka' && m6.parametry(e).dl === 9), stopa = n => otw(m6, n, 'otw:8');
  ok(nogi.length === 6 && mech6.petle.length === 6 && mech6.zazebienia.length >= 4 && !mech6.konflikty.length, 'sześcionóg: sześć nóg (pętli) i rząd pięciu zębatek');
  const tor6 = nogi.map(() => []), r6 = obrot(m6, mech6, () => nogi.forEach((n, j) => tor6[j].push(stopa(n))));
  ok(r6.kroki === 72 && r6.blad < 0.05 && r6.kolizje === 0, 'sześcionóg: pełny obrót korby bez kolizji w żadnym kroku (' + r6.kroki + '/72, błąd pętli ' + r6.blad.toFixed(4) + ', kolizji ' + r6.kolizje + ')');
  const zakres = (t, k) => Math.max(...t.map(p => p[k])) - Math.min(...t.map(p => p[k]));
  ok(tor6.every(t => t.every(p => p[2] < -120)) && tor6.every(t => zakres(t, 0) > 80 && zakres(t, 2) > 10), 'sześcionóg: stopy są cały czas pod ramą i każda robi krok (' + tor6.map(t => Math.round(zakres(t, 0) * 0.4) + ' mm').join(', ') + ')');
  // chód trójnożny: nogi posortowane wzdłuż ramy osobno z każdej strony; trójka A = lewa przednia, prawa środkowa, lewa tylna
  { const sr = t => t.reduce((s, p) => s + p[0], 0) / t.length, strona = z => tor6.map((t, j) => j).filter(j => Math.sign(tor6[j][0][1]) === z).sort((a, b) => sr(tor6[a]) - sr(tor6[b]));
    const L = strona(-1), P = strona(1), A = [L[0], P[1], L[2]], B = [P[0], L[1], P[2]]; let razem = 0, naZmiane = 0, naraz = 0;
    for (let i = 0; i < 72; i++) { for (const T of [A, B]) razem = Math.max(razem, zakres(T.map(j => tor6[j][i]), 2)); naZmiane = Math.max(naZmiane, Math.abs(tor6[A[0]][i][2] - tor6[B[0]][(i + 36) % 72][2])); naraz = Math.max(naraz, Math.abs(tor6[A[0]][i][2] - tor6[B[0]][i][2])); }
    ok(L.length === 3 && P.length === 3 && razem < 0.5 && naZmiane < 0.5 && naraz > 10, 'sześcionóg: nogi chodzą trójkami na zmianę, sąsiednie w przeciwnych fazach (różnica w trójce ' + razem.toFixed(2) + ', między trójkami po pół obrotu ' + naZmiane.toFixed(2) + ')'); }

  // nogi Jansena
  const mj = wczytaj('strandbeest'), mechj = new Mechanika(mj); mechj.przelicz();
  const stopy = mj.elementy.filter(e => e.typ === 'belka' && mj.parametry(e).dl === 9 && mj.el(e.rodzic).typ === 'belka');   // pręt h: od kolana do stopy
  ok(stopy.length === 4 && mechj.petle.length === 20 && !mechj.konflikty.length && mj.uwagi().size === 0, 'nogi Jansena: cztery nogi (dwie pary po obu stronach) po pięć pętli, bez konfliktów');
  const torj = stopy.map(() => []), rj = obrot(mj, mechj, () => stopy.forEach((n, j) => torj[j].push(otw(mj, n, 'otw:8'))));
  ok(rj.kroki === 72 && rj.blad < 0.05 && rj.kolizje === 0, 'nogi Jansena: pełny obrót korby, wszystkie pętle się trzymają, nic w nic nie wchodzi (' + rj.kroki + '/72, błąd pętli ' + rj.blad.toFixed(4) + ', kolizji ' + rj.kolizje + ')');
  // tor stopy ma płaski spód: ponad pół obrotu stopa jest najwyżej 1,6 mm nad najniższym punktem i przesuwa się wtedy o ponad 6 modułów
  const spod = torj.map(t => { const dno = Math.min(...t.map(p => p[2])), d = t.filter(p => p[2] < dno + 4); return { ile: d.length * 5, krok: zakres(d, 0), wys: zakres(t, 2), dno }; });
  ok(spod.every(x => x.ile >= 200 && x.krok > 120 && x.wys > 40), 'nogi Jansena: stopa idzie płasko przez ' + spod.map(x => x.ile + '°').join(' i ') + ' obrotu, krok ' + spod.map(x => Math.round(x.krok * 0.4) + ' mm').join(' i ') + ', unosi się o ' + spod.map(x => Math.round(x.wys * 0.4) + ' mm').join(' i '));
  ok(Math.abs(spod[0].dno - spod[1].dno) < 0.5 && torj[0].every((p, i) => Math.min(p[2], torj[1][i][2]) < spod[0].dno + 6), 'nogi Jansena: obie stopy stają na tej samej wysokości i zawsze któraś stoi na ziemi (najwyżej 2,4 mm nad nią przy zmianie nogi)'); }

/* --- napęd: silnik ma obroty, kierunek i moc --- */
{ const c = kat.czesci.silnik; ok(c.silnik && K.wartosc(kat, c, K.domyslne(c), c.silnik.obroty) === 405 && K.wartosc(kat, c, { ...K.domyslne(c), rozmiar: 'duzy' }, c.silnik.obroty) === 220, 'silnik: średni 405 obr/min, duży 220 obr/min');
  ok(c.parametry.some(p => p.id === 'bieg' && p.opcje.length === 3) && c.parametry.some(p => p.id === 'moc' && p.min === 10 && p.max === 100), 'silnik ma kierunek (naprzód, stop, wstecz) i moc');
  const w = K.sprawdzPrzepis(kat, c, true); ok(!w.bledy.length && w.czesc.silnik && w.czesc.silnik.obroty === c.silnik.obroty, 'sprawdzian przepisu przepuszcza obroty silnika'); }

/* --- zamiana części na inną w tym samym miejscu --- */
{ const mm = new Model(kat), h = mm.dodaj('kadlub'), k = mm.dodaj('kolo', mm.miejsca('kolo').find(x => x.z.id === 'bok:0'), { srednica: 64, szer: 2 }), os = mm.el(k.rodzic), k2 = mm.el(k.para);
  ok(mm.zamienniki(k).includes('walec-drogowy') && mm.zamienniki(k).includes('kolo-lopatkowe') && !mm.zamienniki(k).includes('kolo'), 'koło da się zamienić na inne części z kategorii kół: ' + mm.zamienniki(k));
  const poz0 = k.zaczepRodzica; ok(mm.zamien(k, 'walec-drogowy') && k.typ === 'walec-drogowy' && k2.typ === 'walec-drogowy' && k.rodzic === os.id && mm.parametry(k).srednica === 64, 'zamiana zmienia obie części z pary, zostawia je na osi i przenosi średnicę');
  ok(mm.uklad().get(k.id).ostrzezenia.length === 0 && mm.uwagi().size === 0, 'po zamianie nic nie ostrzega: ' + [...mm.uwagi().values()].flat());
  const a = mm.dodaj('antena', mm.miejsca('antena').find(x => x.z.id === 'gora:4:2')); ok(mm.zamienniki(a).includes('komin') && mm.zamien(a, 'komin') && a.typ === 'komin' && a.zaczepRodzica === 'gora:4:2' && mm.elementy.filter(e => e.nalezy === a.id).length === 2, 'antena zamieniona na komin stoi w tym samym miejscu na dwóch kołkach');
  ok(!mm.zamien(a, 'kolo') && a.typ === 'komin', 'część nie zamieni się na coś, co przypina się inaczej');
  const t0 = JSON.stringify(mm.doPliku()), m2 = new Model(kat); m2.zPliku(JSON.parse(t0)); ok(JSON.stringify(m2.doPliku()) === t0, 'model po zamianie zapisuje się i odczytuje bez zmian'); }

/* --- zgłoszenia Michała 3.12.2026 (wieczór): bez kolizji przy dodawaniu, silnik tylko na osi, losowanie tylko jeżdżących --- */
{ const mm = new Model(kat), h = mm.dodaj('kadlub'), kab = mm.dodaj('kabina', mm.miejsca('kabina').find(x => x.z.id === 'gora:4:2'), { rozmiar: 4 });
  const wszystkie = mm.miejsca('antena'), dobre = mm.bezKolizji(wszystkie, mj => mm.dodaj('antena', mj)), przed = JSON.stringify(mm.doPliku());
  ok(dobre.length > 0 && dobre.length < wszystkie.length, 'z miejsc na antenę zostają tylko te, w których nie wchodzi w kabinę: ' + dobre.length + ' z ' + wszystkie.length);
  ok(JSON.stringify(mm.doPliku()) === przed, 'próbne stawianie części niczego w modelu nie zmienia');
  ok(dobre.every(mj => { const e = mm.dodaj('antena', mj), czysto = mm.uwagi().size === 0 && !mm.uklad().get(e.id).ostrzezenia.length; mm.usun(e.id); return czysto; }), 'w każdym z tych miejsc antena staje bez kolizji i ostrzeżeń');
  // zgłoszone 3.12.2026: silnik wiszący na samej osi kręciłby sobą, nie kołami — silnik przypina się do ramy albo belki
  const k = mm.dodaj('kolo', mm.miejsca('kolo').find(x => x.z.id === 'bok:0')), os = mm.el(k.rodzic);
  ok(mm.miejsca('silnik').every(x => x.el.typ !== 'os') && mm.miejsca('silnik').some(x => x.strona), 'silnika nie da się założyć na samą oś; przypina się go do otworów części');
  const wisi = mm.dodaj('silnik', mm.miejsca('silnik', null, null, true).find(x => x.el === os)); { const mech = new Mechanika(mm); mech.przelicz();
    ok(!mm.silnikTrzyma(wisi) && silnikBezRoboty(mm, mech) && napedy(mm, mech).length === 0, 'silnik wiszący na osi (stary model) niczego nie napędza'); }
  { const mr = new Model(kat), r = mr.dodaj('rama', null, { rozmiar: 'r5x11' }), sil = mr.dodaj('silnik', mr.miejsca('silnik').find(x => x.el === r && x.z.id === 'bok:4:1' && x.strona));
    const on = mr.dodaj('os', mr.miejsca('os').find(x => x.el === sil && x.z.id === 'wyjscie'), { dlugosc: 6 }), mech = new Mechanika(mr); mech.przelicz();
    ok(/^czolo/.test(sil.zaczep) && mr.elementy.filter(x => x.nalezy === sil.id).length === 2 && mr.silnikTrzyma(sil), 'silnik przypięty do ramy staje do niej czołem na dwóch kołkach: ' + sil.zaczep);
    const pr = mr.uklad().get(r.id).m, po = mr.uklad().get(on.id).m; ok(Math.abs(po[12] - pr[12]) % 20 < 1e-6 && mech.wirniki.has(on.id) && !mech.wirnik(sil.id) && mr.uwagi().size === 0, 'oś z wyjścia silnika przechodzi przez otwór ramy i się kręci, korpus stoi'); }
  { const mw = new Model(kat); mw.zPliku(zNapedem('wozek')); const mech = new Mechanika(mw); mech.przelicz(); const sil = mw.elementy.find(e => e.typ === 'silnik');
    ok(mw.el(sil.rodzic).typ === 'rama' && !silnikBezRoboty(mw, mech) && jedzie(mw), 'wózek: silnik jest przypięty do ramy, kręci kołami przez zębatki i wózek jedzie'); }
  // przełącznik „Silnik”: w wózku, wieży i czworonogu silnik da się zdjąć i założyć z powrotem w to samo miejsce
  for (const id of ['wozek', 'wieza', 'czworonog']) { const mx = new Model(kat); mx.scisle = true; mx.zPliku(zNapedem(id));
    const sil = mx.elementy.find(e => e.typ === 'silnik'), os = mx.osSilnika(sil), n0 = mx.elementy.length, poz0 = mx.dzieci(os.id).map(c => mx.uklad().get(c.id).m.slice(12, 15).map(Math.round).join()).join(';');
    ok(mx.silnikZdejmowalny(sil) && mx.el(sil.rodzic).typ !== 'os', id + ': silnik jest przypięty do ramy i da się go zdjąć');
    mx.usun(sil.id); const mech1 = new Mechanika(mx); mech1.przelicz();
    ok(!mx.elementy.some(e => e.typ === 'silnik') && mx.elementy.length === n0 - 3 && !!mx.el(os.id) && mech1.wirniki.has(os.id) && mx.uwagi().size === 0, id + ': po zdjęciu silnika (z dwoma kołkami) oś napędowa zostaje i dalej się kręci');
    const e = mx.osieNaSilnik().some(o => o.id === os.id) && mx.silnikNaOs(mx.el(os.id), { rozmiar: 'sredni', moc: 30 }), mech2 = new Mechanika(mx); mech2.przelicz();
    ok(!!e && mx.osSilnika(e).id === os.id && !silnikBezRoboty(mx, mech2) && mx.uwagi().size === 0 && mx.dzieci(os.id).map(c => mx.uklad().get(c.id).m.slice(12, 15).map(Math.round).join()).join(';') === poz0, id + ': silnik wraca na tę samą oś, części na osi zostają na miejscu'); }
  ok(K.domyslne(kat.czesci.silnik).moc === 30 && !['silnik-pu', 'serwo', 'hub', 'skrzynka-baterii', 'akumulator', 'przegub'].some(t => kat.czesci[t]) && !(kat.kategorie || []).some(k => k.czesci.includes('wahacz')), 'na półce nie ma części, które nic nie robią, ani wymyślonego wahacza; silnik startuje na 30% mocy');
  // losowanie: każda maszyna przejeżdża próbę toru
  let stoi = 0; for (let z = 1; z <= 12; z++) { const ml = new Model(kat); ml.zPliku(losuj(kat, z)); if (!jedzie(ml)) stoi++; }
  ok(stoi === 0, 'każda z 12 wylosowanych maszyn przejeżdża próbę płaskiego toru bez przewrotki (nie jedzie: ' + stoi + ')'); }

/* --- zgłoszone 3.12.2026: zazębione zębatki stożkowe nie dotykały się (4 mm szpary), a po poprawce zęby nie mogą wchodzić w zęby --- */
{ const { Manifold, Mesh } = W3, lib = JSON.parse(readFileSync(join(R, 'katalog/losowe.json'), 'utf8')), maszyny = (Array.isArray(lib) ? lib : lib.maszyny || []).map(x => x.model || x);
  const siatka = (m, e) => { const c = m.czesc(e), par = m.parametry(e), r = zbuduj(W3, K.bryla(kat, c, par), K.zaczepy(kat, c, par), K.goraDruku(c)); return new Manifold(new Mesh({ numProp: 3, vertProperties: r.calosc.v, triVerts: r.calosc.t })); };
  const pary = new Map();
  for (const d of maszyny) { const m = new Model(kat); m.zPliku(JSON.parse(JSON.stringify(d))); const me = new Mechanika(m); me.przelicz();
    for (const z of me.zazebienia) { if (z.rodzaj !== 'stozkowe') continue; const A = m.el(z.A.id), B = m.el(z.B.id), k = m.parametry(A).zeby + '/' + m.parametry(B).zeby; if (pary.has(k)) continue;
      const sa = siatka(m, A), sb = siatka(m, B), w = me.wirnik(A.id); let wsp = 0, szp = 0;
      for (let i = 0; i < 6; i++) { const u = m.uklad(), a = sa.transform(u.get(A.id).m), b = sb.transform(u.get(B.id).m); wsp = Math.max(wsp, Manifold.intersection(a, b).volume() * 0.064); szp = Math.max(szp, a.minGap(b, 20) * 0.4); me.krec(w, 360 / m.parametry(A).zeby / 6 + 1); }
      pary.set(k, { wsp: +wsp.toFixed(1), szp: +szp.toFixed(2) }); } }
  ok(pary.size >= 2 && [...pary.values()].every(p => p.wsp <= 8 && p.szp <= 0.3), 'zazębione zębatki stożkowe dotykają się i nie wchodzą w siebie przez cały obrót: ' + JSON.stringify([...pary])); }

/* --- zgłoszone 3.12.2026: model od Claude'a z jedną niepasującą częścią przepadał; program zdejmuje ją i oddaje resztę --- */
{ const d = JSON.parse(readFileSync(join(R, 'katalog/modele/lazik.klocki'), 'utf8')), m = new Model(kat); m.zPliku(d);
  const e = m.elementy.find(x => !m.czesc(x).lacznik && x.rodzic != null && !m.dzieci(x.id).length), id = Math.max(...m.elementy.map(x => x.id)) + 1;
  const d2 = m.doPliku(); d2.elementy.push({ ...JSON.parse(JSON.stringify(e)), id }); const m2 = new Model(kat); m2.zPliku(d2);
  const przed = probaModelu(m2).length, u = ratujModel(m2);
  ok(przed > 0 && Array.isArray(u) && u.length === 1 && !m2.el(id) && probaModelu(m2).length === 0, 'ratunek modelu zdejmuje część, która wchodzi w inną, i zostawia resztę: ' + JSON.stringify({ przed, u }));
  const m3 = new Model(kat); m3.zPliku({ format: 'klocki', wersja: 4, elementy: [], polaczenia: [] }); ok(ratujModel(m3) === null, 'z pustego modelu nie ma czego ratować');
  // recenzja 3.12.2026: model od Claude'a z silnikiem bez baterii nie przepada — ratunek zdejmuje silnik
  const m4 = new Model(kat); m4.zPliku(zNapedem('wozek')); m4.naped = null; const u4 = ratujModel(m4);
  ok(Array.isArray(u4) && !m4.elementy.some(e => e.typ === 'silnik') && probaModelu(m4).length === 0, 'ratunek zdejmuje silnik bez baterii i zostawia pojazd: ' + JSON.stringify(u4)); }

/* --- kółko z zapadką (robak ma pełznąć, 3.12.2026): popchnięte do przodu toczy się, do tyłu się zapiera --- */
{ const jedz = (typ, v0) => { const m = new Model(kat), b = m.dodaj('belka', null, { dl: 9 });
    for (const z of ['otw:1', 'otw:7']) m.dodaj(typ, m.miejsca(typ, null, {}).find(x => x.el === b && x.z.id === z), typ === 'kolo-lego' ? { srednica: 30 } : {});
    const me = new Mechanika(m); me.przelicz(); const j = new Jazda(m, me, 'plasko', null, 0); for (let i = 0; i < 60; i++) j.krok(1 / 30);
    const x0 = j.s.x; j.s.vx = v0; for (let i = 0; i < 30; i++) j.krok(1 / 30); return j.s.x - x0; };
  const p = jedz('kolko-zapadka', 300), t = jedz('kolko-zapadka', -300), k = jedz('kolo-lego', 300);
  ok(p > 30 && Math.abs(t) < 8 && Math.abs(k) < 8, 'kółko z zapadką toczy się w jedną stronę, w drugą się zapiera; zwykłe koło bez napędu hamuje: ' + [p, t, k].map(Math.round).join(' / ')); }

/* --- zawieszenie z prawdziwych części (4.12.2026): belka na kołku + amortyzator LEGO zamiast wymyślonego wahacza --- */
{ const { amortyzuj } = await import('../renderer/maszyny/amortyzator.js');
  const buduj = (otworRamy, otworRamienia) => { const m = new Model(kat); m.scisle = true; const rama = m.dodaj('rama', null, { rozmiar: 'r5x11' });
    const arm = m.dodaj('belka', m.miejsca('belka', null, { dl: 7 }).find(x => x.el === rama && x.z.id === 'bok:8:0' && x.strona === 1), { dl: 7 }); m.ustawLuz(arm, true);
    for (const k of [0, 90, 180, 270]) { arm.kat = k; m.zmiana(); if (m.wSwiecie(arm, m.zaczep(arm, 'otw:6')).p[0] > 150) break; }
    let r = null, blad = ''; const n0 = m.elementy.length; try { r = amortyzuj({ m }, { ramie: arm, otworRamienia, rama, otworRamy }); } catch (e) { blad = e.message; }
    return { m, rama, arm, r, blad, dodane: m.elementy.length - n0 }; };
  const a = buduj('bok:6:1', 'otw:5'), b = buduj('bok:2:0', 'otw:5');
  ok(!!a.r && Math.abs(a.r.tloczysko.suw || 0) <= 10 && a.m.uwagi().size === 0, 'amortyzator 6,5 od przekładki na ramie do belki na kołku: pętla domknięta, tłoczysko w skoku ' + (a.r ? Math.round(a.r.tloczysko.suw || 0) : a.blad));
  ok(!b.r && b.dodane === 0 && /skok/.test(b.blad), 'amortyzator, który nie sięga, nie zostaje w modelu: ' + b.blad);
  // w jeździe pętla jest zawieszeniem: swobodą jest belka z kołem, ciężar ugina ją, a tłoczysko zostaje w skoku
  const kp = a.m.miejsca('kolo-lego', null, { srednica: 43 }), ko = kp.find(x => x.el === a.arm && x.z.id === 'otw:6'); a.m.dodaj('kolo-lego', ko, { srednica: 43 });
  a.m.dodaj('kolo-lego', a.m.miejsca('kolo-lego', null, { srednica: 43 }).find(x => x.el === a.rama && x.z.id === 'bok:0:0'), { srednica: 43 });
  const me = new Mechanika(a.m); me.przelicz(); const j = new Jazda(a.m, me, 'plasko', null, 0); let mn = 0, smn = 0;
  for (let i = 0; i < 60; i++) { j.krok(1 / 30); for (const z of j.zaw) mn = Math.min(mn, z.th); smn = Math.min(smn, a.r.tloczysko.suw || 0); }
  ok(j.zaw.length === 1 && j.zaw[0].w.el === a.arm && mn < -0.01 && smn > -10.01 && smn < -0.5, 'w jeździe belka z amortyzatorem ugina się pod ciężarem (' + (mn * 57.3).toFixed(1) + '°, tłoczysko ' + smn.toFixed(1) + ') i nie dobija');
  // stary plik z wahaczem dalej się otwiera (wahacz schowany z półki, ale wczytany)
  ok(!!kat.czesci.wahacz && !(kat.kategorie || []).some(k => k.czesci.includes('wahacz')) && kat.kategorie.some(k => k.czesci.includes('amortyzator')), 'wahacz schowany z półki (stare pliki się otwierają), amortyzator na półce'); }

/* --- numery LEGO do listy zakupów (4.12.2026): każdy klucz pasuje do parametrów części --- */
{ const zleN = [];
  for (const [typ, n] of Object.entries(kat.numery || {})) {
    const c = kat.czesci[typ] || (typ === 'os' ? { parametry: [{ id: 'dlugosc' }] } : typ === 'lancuch' || typ.startsWith('kolek') ? { parametry: [] } : null); if (!c) { zleN.push(typ + ': nie ma takiej części'); continue; }
    for (const p of n.klucz || []) if (!c.parametry.some(q => q.id === p)) zleN.push(typ + ': brak parametru ' + p);
    for (const k of Object.keys(n.numery)) if ((k === '*') !== !(n.klucz || []).length || k.split('/').length !== Math.max(1, (n.klucz || []).length)) zleN.push(typ + ': klucz ' + k);
    for (const k of n.niepewne || []) if (!n.numery[k]) zleN.push(typ + ': niepewny bez numeru ' + k);
  }
  const nr = (t, p) => (K.numerLego(kat, t, p) || {}).numer;
  ok(!zleN.length && nr('belka', { dl: 15 }) === '32278' && nr('amortyzator', { rozmiar: 'r95' }) === '2909c03' && nr('os', { dlugosc: 8 }) === '3707' && nr('belka', { dl: 4 }) === undefined && K.numerLego(kat, 'kolo-lego', { srednica: 43 }).pewny === false,
    'numery LEGO pasują do parametrów części (belka 15 = 32278, amortyzator 9,5 = 2909c03, oś 8 = 3707; belki 4 nie ma; koło 43 niepewne) ' + zleN.join('; ')); }

/* --- recenzja 4.12.2026: spięcie nie ukrywa przebicia — dwie belki w tej samej warstwie dalej świecą na czerwono --- */
{ const m = new Model(kat); const rama = m.dodaj('rama', null, { rozmiar: 'r5x11' });
  const mj = z => m.miejsca('belka', null, { dl: 7 }).find(x => x.el === rama && x.z.id === z && x.strona === 1);
  const a = m.dodaj('belka', mj('bok:2:0'), { dl: 7 }); m.ustawLuz(a, true); const b = m.dodaj('belka', mj('bok:4:1'), { dl: 7 }); m.ustawLuz(b, true); b.kat = 90; m.zmiana();
  const przed = m.uwagi().size; m.spnij(m.otworyDoSpiecia(a).find(x => x.z.id === 'otw:2'), m.otworyDoSpiecia(b).find(x => x.z.id === 'otw:4'));
  ok(przed === 2 && m.uwagi().size === 2, 'dwie belki spięte w tej samej warstwie dalej się przebijają (ostrzeżenie zostaje): ' + przed + ' → ' + m.uwagi().size); }

console.log(zle ? `Nie przeszło: ${zle} z ${ile}.` : `W porządku: ${ile} sprawdzianów.`);
process.exitCode = zle ? 1 : 0;

// Klocki — okno: półka, „część w ręce”, zaznaczenie i parametry, pliki, cofanie, motyw, język, ustawienia, skróty,
// aktualizacje i polecenia testowe (window.klockiTest).
import { $, isMac, keyText, zagraj, toast, toggleMenu, refreshMenu, closeMenu, menuOpen, segInit } from './ui.js';
import { Viewer, miniatura, miniaturaObraz } from './viewer.js';
import { wczytajKatalog, sprawdzPrzepis, domyslne, bryla as brylaCzesci, zaczepy as zaczepyCzesci, goraDruku, wartosc as wartoscCzesci } from './katalog.js';
import { nowaCzesc, zbudujPojazd, PROBY } from './claude.js';
import { Model, FORMAT, WERSJA } from './model.js';
import { Bryly } from './bryly-klient.js';
import { drukOkno } from './druk-okno.js';
import { Mechanika } from './mechanika.js';
import { punkt } from './macierze.js';
import { losuj, silnikBezRoboty, sprawna } from './losuj.js';
import { dokladneMiejsca } from './dokladnie.js';
import { Jazda, TORY } from './jazda.js';
import { DOPASOWANIE, PROBKA } from './bryly.js';
import { doDruku, mf3 } from './druk.js';

const api = window.api, root = document.documentElement, errors = [];
addEventListener('error', e => errors.push(e.message));
addEventListener('unhandledrejection', e => errors.push(String(e.reason && e.reason.message || e.reason)));
root.classList.remove('frame-web');
root.classList.add(api.web ? 'frame-web' : isMac ? 'frame-mac' : 'frame-win');
api.onFullscreen(v => root.classList.toggle('fs', v));
const store = {
  get(k, d) { try { return localStorage.getItem('klocki.' + k) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('klocki.' + k, v); } catch (e) {} },
};

/* ---------- widok i katalog ---------- */
let viewer = null;
try { viewer = new Viewer($('#gl')); } catch (e) { errors.push(e.message); toast(_t('Nie udało się uruchomić widoku 3D')); }
const kat = await wczytajKatalog();
// bryły z wątku: gdy któraś jest gotowa, widok podmienia podgląd (jedno odświeżenie na klatkę)
let brylyT = 0;
const bryly = new Bryly((klucz, blad) => { if (blad) errors.push('bryła: ' + blad); cancelAnimationFrame(brylyT); brylyT = requestAnimationFrame(() => pokaz()); });
if (viewer) viewer.bryly = bryly;
// własne części (przepisy od Claude'a) z danych programu: sprawdzane tak samo jak przy przyjmowaniu
try { for (const c of await api.partsList()) { const w = sprawdzPrzepis(kat, c); if (w.czesc && !Object.hasOwn(kat.czesci, w.czesc.id)) kat.czesci[w.czesc.id] = w.czesc; } } catch (e) { errors.push('własne części: ' + e.message); }
const model = new Model(kat);
let zaz = null, reka = null;            // zaznaczony element (id) i część „w ręce” (typ)
let spinam = null;   // spinanie dwóch otworów: { el, moje, a, cele } — najpierw otwór zaznaczonej części, potem otwór drugiej
let rekaPar = null, rekaPrzenies = null; // w ręce: kopia z tymi parametrami (powielanie) albo istniejący element (przenoszenie)
let plik = null, zapisany = true;       // plik: { path, name, odcisk }
let cofnij = [], ponow = [];

/* ---------- motyw i język ---------- */
const sysDark = matchMedia('(prefers-color-scheme: dark)');
let themeMode = store.get('theme', 'system');
function applyTheme() {
  const t = themeMode === 'system' ? (sysDark.matches ? 'dark' : 'light') : themeMode;
  root.dataset.theme = t;
  if (viewer) viewer.theme(t);
  const cs = getComputedStyle(root);
  api.chromeColors(cs.getPropertyValue('--bg').trim(), cs.getPropertyValue('--muted').trim());
}
function setTheme(m) { themeMode = m; store.set('theme', m); applyTheme(); }
sysDark.addEventListener('change', applyTheme);
function changeLang(l) { setLang(l); api.lang(_lang); updShow(upd); if (!$('#keysModal').hidden) keysFill(); if (!$('#dopModal').hidden) dopFill(); if (!$('#claudeModal').hidden) claudeRysuj(); polka(); glowny(); odswiez(); }

/* ---------- półka ---------- */
const SVGNS = 'http://www.w3.org/2000/svg', IKONA_ATR = /^(x|y|width|height|rx|ry|cx|cy|r|d|x1|y1|x2|y2|points)$/;
// ikona części to dane ([znacznik, atrybuty]); budujemy ją sami, żeby przepis nie mógł wstawić niczego innego
function ikona(dane) {
  const s = document.createElementNS(SVGNS, 'svg');
  for (const [k, v] of [['viewBox', '0 0 28 28'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.5'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) s.setAttribute(k, v);
  for (const [tag, atr] of dane || []) {
    if (!/^(rect|circle|path|line|polyline|polygon|ellipse)$/.test(tag)) continue;
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(atr || {})) if (IKONA_ATR.test(k) && (typeof v === 'number' || /^[\d\s.,MmLlHhVvCcSsQqTtAaZz-]*$/.test(v))) e.setAttribute(k, v);
    s.append(e);
  }
  return s;
}
// Półka: kategorie części (najpierw drukowane, za kreską klocki LEGO „z pudła”). Kategoria wysuwa szufladę z częściami;
// kategoria z jedną częścią daje ją od razu do ręki. Części od Claude'a mają własną kategorię.
const kategorie = () => { const moje = Object.keys(kat.czesci).filter(t => kat.czesci[t].pochodzenie === 'claude'); return [...kat.kategorie.map(k => (k.id === 'mechanizmy' ? { ...k, czesci: [...k.czesci, 'lancuch', 'gumka', 'lina'] } : k)), ...[{ id: 'moje', nazwa: 'Moje części', czesci: moje.slice().reverse(), ikona: [['path', { d: 'M4 11h20v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z' }], ['path', { d: 'M3 7h22v4H3z' }], ['path', { d: 'M11 15h6' }]] }].filter(k => k.czesci.length)]; };   // skrzynka „Moje części” jest, gdy masz swoje części
const kategoriaTypu = typ => kategorie().find(k => k.czesci.includes(typ)) || null;
const przyciskTypu = typ => { const k = kategoriaTypu(typ); return k ? $('#polka').querySelector(`[data-kat="${k.id}"]`) : null; };
let szuflada = null;   // id otwartej kategorii
const GWIAZDKA = [['path', { d: 'M14 3.5l2.4 6.6 6.6 2.4-6.6 2.4L14 21.5l-2.4-6.6L5 12.5l6.6-2.4z' }], ['path', { d: 'M22 18.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z' }]];
function polka() {
  const n = $('#polka'); n.textContent = ''; let byloLego = false;
  for (const k of kategorie()) {
    if (k.id === 'moje' && !byloLego) { byloLego = true; const kr = document.createElement('div'); kr.className = 'pkre'; n.append(kr); }
    const b = document.createElement('button'), on = (reka && rekaPrzenies == null && k.czesci.includes(reka)) || szuflada === k.id;
    b.className = 'pk' + (on ? ' on' : ''); b.dataset.tip = k.nazwa; b.dataset.kat = k.id; if (k.lego) b.dataset.tip2 = _t('z pudła LEGO');
    b.setAttribute('aria-label', _t(k.nazwa)); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-haspopup', 'true');
    b.append(ikona(k.ikona || (k.czesci[0] ? model.czesc({ typ: k.czesci[0] }).ikona : [])));
    // kategoria z jedną częścią daje ją od razu do ręki — poza „Moje części”: tam szuflada pokazuje miniatury
    b.onclick = () => { if (k.czesci.length === 1 && k.id !== 'moje') { otworzSzuflade(null); wezDoReki(k.czesci[0], b); } else otworzSzuflade(szuflada === k.id ? null : k.id); };
    n.append(b);
  }
  // na końcu, za kreską: zamówienie nowej części u Claude'a (pojazd od Claude'a zamawia się w galerii maszyn)
  { const kr = document.createElement('div'); kr.className = 'pkre'; const b = document.createElement('button'); b.className = 'pk claude'; b.id = 'claudeCzesc';
    b.dataset.tip = 'Zamów część'; b.dataset.tip2 = _t('Claude ją zaprojektuje'); b.setAttribute('aria-label', _t('Zamów część')); b.append(ikona(GWIAZDKA)); b.onclick = () => otworzClaude('czesc'); n.append(kr, b); }
  if (szuflada) otworzSzuflade(szuflada);
}
let szukajMoje = '';
function otworzSzuflade(id) {
  const k = id && kategorie().find(x => x.id === id), sz = $('#szuflada'); szuflada = k ? k.id : null;
  for (const b of $('#polka').querySelectorAll('[data-kat]')) { const on = b.dataset.kat === szuflada || (reka && rekaPrzenies == null && kategoriaTypu(reka) && kategoriaTypu(reka).id === b.dataset.kat); b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', String(!!on)); b.setAttribute('aria-expanded', String(b.dataset.kat === szuflada)); }
  if (!k) { sz.classList.remove('on'); sz.setAttribute('aria-hidden', 'true'); for (const b of sz.querySelectorAll('button')) b.tabIndex = -1; return; }
  sz.textContent = ''; sz.setAttribute('aria-hidden', 'false'); sz.setAttribute('aria-label', _t(k.nazwa));
  // Moje części: siatka miniatur (najnowsze na górze), przewijana; od 10 części pole „Szukaj”
  const siatka = k.id === 'moje'; sz.classList.toggle('siatka', siatka);
  let lista = k.czesci;
  if (siatka && k.czesci.length >= 10) {
    const pole = document.createElement('input'); pole.className = 'pole szukaj'; pole.type = 'search'; pole.placeholder = _t('Szukaj'); pole.value = szukajMoje; pole.spellcheck = false;
    pole.oninput = () => { szukajMoje = pole.value; for (const b of sz.querySelectorAll('.sz')) b.hidden = !!szukajMoje && !b.textContent.toLowerCase().includes(szukajMoje.toLowerCase()); };
    sz.append(pole); setTimeout(() => pole.focus({ focusVisible: false }), 50);
  }
  for (const typ of lista) {
    const c = model.czesc({ typ }), b = document.createElement('button'), s = document.createElement('span'), on = reka === typ && rekaPrzenies == null;
    b.className = 'sz' + (on ? ' on' : ''); b.dataset.typ = typ; b.setAttribute('aria-pressed', String(on));
    s.textContent = _t(c.nazwa); b.append(c.pochodzenie === 'claude' ? obrazekCzesci(c) : ikona(c.ikona), s); if (c.pochodzenie === 'claude') b.classList.add('mini');
    // skąd część: klocek z pudła LEGO czy do wydrukowania
    const zn = document.createElement('span'); zn.className = 'zn' + (c.pochodzenie === 'lego' || c.lacznik ? '' : ' druk'); zn.textContent = _t(c.pochodzenie === 'lego' || c.lacznik ? 'z pudła' : 'do druku'); b.append(zn);
    b.onclick = () => { const kb = przyciskTypu(typ); otworzSzuflade(null); wezDoReki(typ, kb); };
    sz.append(b);
  }
  // szuflada wysuwa się obok swojej kategorii; przy dole okna podjeżdża do góry
  if (siatka && szukajMoje) for (const b of sz.querySelectorAll('.sz')) b.hidden = !b.textContent.toLowerCase().includes(szukajMoje.toLowerCase());
  const r = $('#polka').querySelector(`[data-kat="${k.id}"]`).getBoundingClientRect(), h = siatka ? Math.min(innerHeight - 160, Math.ceil(k.czesci.length / 3) * 118 + 70) : k.czesci.length * 56 + 12;
  sz.style.top = Math.max(60, Math.min(r.top - 6, innerHeight - h - 90)) + 'px';
  sz.classList.add('on');
}
addEventListener('pointerdown', e => { if (szuflada && !e.target.closest('#szuflada, #polka')) otworzSzuflade(null); }, true);
// czy część musi być do czegoś przypięta (nie może zaczynać modelu)
const potrzebujeMiejsca = typ => { const c = model.czesc({ typ }); return !!c.lacznik || (c.naOsi !== undefined && !c.mozeSam); };
function brakMiejsca(typ) {
  const c = model.czesc({ typ });
  if (c.silnik) return 'Silnik przypina się do belki albo ramy — potem włóż oś w jego wyjście';
  if (typ === 'os' || model.parami(typ)) return 'Nie ma wolnego otworu na oś';
  if (c.naOsi !== undefined && !c.mozeSam) return 'Ta część siedzi na osi — najpierw włóż oś w otwór';
  if (!c.lacznik && (c.zaczepy.find(z => z.grupa === (c.mocowanie[0] || [])[0]) || {}).typ === 'suwak') return 'Ta część jeździ w prowadnicy albo w cylindrze — najpierw przypnij jedno z nich';
  return 'Nie ma wolnego miejsca dla tej części';
}
function wezDoReki(typ, b) {
  if (reka === typ && rekaPrzenies == null && !rekaPar) { ustawReke(null); return; }
  if (!model.elementy.length) {
    if (potrzebujeMiejsca(typ)) { zagraj(b, 'nie'); toast(_t('Zacznij od belki, ramy, silnika albo kadłuba — do nich przypina się resztę')); return; }
    zmien(() => { zaz = model.dodaj(typ).id; }); return;
  }
  ustawReke(typ);
  if (!miejscaReki().length) { ustawReke(null); zagraj(b, 'nie'); toast(_t(brakMiejsca(typ))); }
}
// wolne miejsca dla tego, co jest w ręce
let miejscaPam = null;   // miejsca dla tego, co jest w ręce, policzone raz na stan modelu
// Po szybkim sprawdzeniu wątek brył sprawdza każde miejsce na prawdziwych bryłach i zabiera kropki, w których część
// weszłaby w inną (renderer/dokladnie.js). Trwa chwilę; w tym czasie kropki już są.
const brylaEl = async (m, e) => {
  if (e.typ === 'os') { const w = await bryly.czekaj('O:' + m.parametry(e).dlugosc, () => ({ os: m.parametry(e).dlugosc })); return w && w.calosc; }
  const c = m.czesc(e), par = m.parametry(e);
  const w = await bryly.czekaj(bryly.klucz(e.typ, par), () => ({ prymitywy: m.bryla(e), zaczepy: m.zaczepy(e), gora: c.pochodzenie === 'lego' ? null : goraDruku(c) })); return w && w.calosc;
};
const przetnijW = async (a, b) => { const w = await bryly.czekaj('P:' + (++przetnijW.nr), () => ({ przeciecie: { a, b } })); return w ? w.objetosc : 0; };
przetnijW.nr = 0;
async function sprawdzDokladnie(klucz, typ, par, lista, przenies) {
  if (!bryly || !lista.length) return;
  let dobre; try { dobre = await dokladneMiejsca(model, typ, par, lista, { bryla: brylaEl, przetnij: przetnijW, przenies, przerwij: () => !miejscaPam || miejscaPam.klucz !== klucz }); } catch (err) { errors.push('dokładne miejsca: ' + err.message); return; }
  if (!dobre || !miejscaPam || miejscaPam.klucz !== klucz || dobre.length === lista.length) return;   // ręka się zmieniła albo wszystko dobre
  miejscaPam.lista = dobre; viewer.pokazDuch(null); pokaz();
  if (!dobre.length) { reka = null; ustawReke(null); toast(_t('Nie ma wolnego miejsca dla tej części')); }
}
// Pasy (łańcuch, gumka, lina): kropki na częściach, na które da się je założyć — łańcuch i gumka: najpierw pierwsza
// część, potem druga (tylko pasujące do pierwszej), lina: jeden klik na bęben.
let pasStart = null;
const ZACZEP_PASA = { id: 'pas', grupa: 'pas', typ: 'os', rola: 'gniazdo', p: [0, 0, 0], n: [0, 1, 0], przelotowy: false, dlugosc: 0 };
function miejscaPasa(rodzaj) {
  const s = pasStart != null && model.el(pasStart);
  const lista = model.elementy.filter(e => (s ? e !== s && model.pasPasuje(rodzaj, s, e) : model.dlaPasa(rodzaj, e) && (rodzaj === 'lina' || model.elementy.some(f => f !== e && model.pasPasuje(rodzaj, e, f)))));
  return lista.map(e => ({ el: e, z: ZACZEP_PASA }));
}
function miejscaReki() {
  if (spinam) return spinam.a ? spinam.cele : spinam.moje;
  if (!reka) return [];
  { const pr = pasReki(reka); if (pr) return miejscaPasa(pr); }
  const klucz = reka + '|' + JSON.stringify(rekaPar) + '|' + rekaPrzenies + '|' + model.elementy.length + '|' + cofnij.length;
  if (miejscaPam && miejscaPam.klucz === klucz) return miejscaPam.lista;
  const e = rekaPrzenies != null && model.el(rekaPrzenies), c = model.czesc({ typ: reka });
  let lista = e ? model.miejscaDla(e) : model.miejsca(reka, null, rekaPar);
  // silnik zakłada się tylko na koniec osi — tam, gdzie będzie ją napędzał
  if (c && c.silnik && !e) lista = lista.filter(x => x.strona);   // silnik przypina się do belki albo ramy
  // zostają tylko miejsca, w których część się zmieści bez wchodzenia w inne
  const typ = reka, par = rekaPar;
  lista = model.bezKolizji(lista, mj => (e ? (model.przenies(e, mj) ? e : null) : model.dodaj(typ, mj, par)));
  miejscaPam = { klucz, lista }; sprawdzDokladnie(klucz, typ, par, lista, e ? e.id : null); return lista;
}
let rekaObrot = 0;   // ile razy obrócić część w ręce o 90° (klawisz R przed przypięciem)
function ustawReke(typ, par = null, przenies = null) {
  if (typ !== reka) rekaObrot = 0;
  spinam = null; reka = typ; rekaPar = typ ? par : null; rekaPrzenies = typ ? przenies : null; pasStart = null;
  for (const b of $('#polka').querySelectorAll('[data-kat]')) { const k = typ && !przenies && kategoriaTypu(typ), on = !!k && k.id === b.dataset.kat; b.classList.toggle('on', on || b.dataset.kat === szuflada); b.setAttribute('aria-pressed', String(on)); }
  $('#reka').hidden = !typ;
  if (typ) {
    $('#rekaNazwa').textContent = _t(model.czesc({ typ }).nazwa);
    const pas = pasReki(typ);
    $('#rekaRada').textContent = _t(pas === 'lina' ? 'kliknij bęben wyciągarki' : pas ? 'kliknij pierwszą, potem drugą' : przenies ? 'kliknij pomarańczową kropkę' : 'kliknij pomarańczową kropkę · R obraca');
    const b = przyciskTypu(typ) || $('#polka'), r = b.getBoundingClientRect();
    if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' });
    $('#reka').style.top = (r.top + r.height / 2) + 'px';
  }
  pokaz();
}

/* ---------- zmiany, cofanie, sesja ---------- */
const stanModelu = () => JSON.stringify(model.doPliku());
// Każda zmiana przechodzi tędy. Zmiana, po której coś nowego w coś wchodzi (albo traci miejsce), jest cofana —
// program nie pozwala zbudować czegoś, czego nie da się złożyć. Wyjątek: cały nowy model (bezSprawdzania).
const klopoty = () => new Set([...model.uwagi().keys(), ...[...model.uklad()].filter(([, u]) => u.ostrzezenia.length).map(([id]) => id)]);
function zmien(f, bezSprawdzania) {
  const przed = stanModelu(), zle0 = bezSprawdzania ? null : klopoty();
  f();
  if (stanModelu() === przed) { odswiez(); return; }
  if (zle0 && [...klopoty()].some(id => !zle0.has(id))) {
    model.zPliku(JSON.parse(przed)); if (zaz != null && !model.el(zaz)) zaz = null;
    odswiez(); toast(_t('Tak się nie da — coś by w coś weszło')); return;
  }
  dodajCofnij(przed); zapisany = false; odswiez(); sesja();
}
function dodajCofnij(przed) { cofnij.push(przed); if (cofnij.length > 200) cofnij.shift(); ponow = []; }
function historia(wstecz) {
  const z = wstecz ? cofnij : ponow, do_ = wstecz ? ponow : cofnij;
  if (!z.length) { toast(_t(wstecz ? 'Nie ma czego cofnąć' : 'Nie ma czego ponowić')); return; }
  do_.push(stanModelu()); model.zPliku(JSON.parse(z.pop()));
  if (zaz != null && !model.el(zaz)) zaz = null;
  zapisany = false; odswiez(); sesja();
}
// sesja zapisuje się od razu: zamknięcie okna nie pyta o zapis, bo praca wraca po ponownym uruchomieniu
function sesja() { store.set('sesja', JSON.stringify({ plik, zapisany, model: model.doPliku() })); }

/* ---------- widok, panel, napisy ---------- */
const czesciowe = () => model.elementy.filter(e => !model.czesc(e).lacznik);
const zPudla = el => model.czesc(el).pochodzenie === 'lego';
const mech = new Mechanika(model);
// łącznik-pas (łańcuch, gumka, lina) w ręce: jego rodzaj; w przepisach części „pas” to promień biegu, nie rodzaj
const pasReki = typ => { const c = typ && model.czesc({ typ }); return c && c.lacznik && typeof c.pas === 'string' ? c.pas : null; };
const zablokowane = () => new Set(mech.konflikty.flatMap(k => k.ids));
function pokaz() {
  if (!viewer || tryb === 'druk') return;
  if (tryb === 'jedz') { jazdaRysuj(true); return; }
  if (tryb === 'buduj' && (sam || chwycony)) { const w = chwycony || (sam && ostatni && mech.wirniki.get(ostatni.id)) || null; viewer.pokaz(model, null, [], { wybrane: new Set(w ? mech.zespol(w).flatMap(x => x.czlonkowie) : []), zle: zablokowane(), stoj: krecStoi }); krecStoi = true; return; }
  viewer.pokaz(model, zaz, miejscaReki(), { zle: new Set([...zablokowane(), ...model.uwagi().keys(), ...model.bezBaterii()]) });
}

/* ---------- tryb „Pokręć”: mechanizm w ruchu ---------- */
let chwycony = null, najechany = null, ostatni = null, krecStoi = false, sam = 0, samT = 0;
const nazwyWirnika = w => { const n = w.czlonkowie.map(id => model.el(id)).filter(e => e && !model.czesc(e).lacznik).map(e => { const c = model.czesc(e); return _t(c.nazwa) + (c.zebatka !== undefined && model.parametry(e).zeby !== undefined ? ' ' + model.parametry(e).zeby : ''); }); return n.length ? [...new Set(n)].join(', ') : _t('Oś'); };
const liczba = x => String(Math.round(x * 100) / 100).replace('.', _lang === 'en' ? '.' : ',');
function predkosc(q) {
  const a = Math.abs(q), s = a > 1.001 ? liczba(a) + '× ' + _t('szybciej') : a < 0.999 ? liczba(1 / a) + '× ' + _t('wolniej') : _t('tak samo szybko');
  return s + (q < 0 ? ', ' + _t('w przeciwną stronę') : '');
}
function mechPanel() {
  const w = chwycony || najechany || (ostatni && mech.wirniki.get(ostatni.id)) || null, o = $('#mOstrz'), l = $('#mLista');
  o.textContent = ''; l.textContent = '';
  $('#mIle').textContent = mech.wirniki.size ? _ile(mech.wirniki.size, 'część ruchoma', 'części ruchome', 'części ruchomych') : '';
  const ostrz = t => { const d = document.createElement('div'); d.className = 'ostrz'; d.textContent = _t(t); o.append(d); };
  if (mech.konflikty.some(k => k.rodzaj === 'blokada')) ostrz('Czerwone zębatki się blokują: łączą te same osie na dwa różne sposoby. Zdejmij jedną z nich.');
  if (mech.konflikty.some(k => k.rodzaj === 'wchodza')) ostrz('Czerwone zębatki wchodzą w siebie — stoją za blisko.');
  if (mech.konflikty.some(k => k.rodzaj === 'spiecie')) ostrz('Czerwone części są spięte, ale ich otwory się nie spotykają. Zmień długość albo rozepnij.');
  $('#mOpis').textContent = !mech.wirniki.size ? _t('Nic się tu jeszcze nie rusza. Włóż oś w otwór, a na nią koło, zębatkę albo korbę.')
    : !w ? _t('Złap koło, zębatkę, korbę albo dźwignię i przeciągnij. Zobaczysz, co rusza się razem.') : '';
  if (!w) return;
  const sl = silniki().find(x => x.w.grupa === w.grupa && x.v), obr = q => liczba(Math.round(Math.abs(sl.obroty * q / (mech.przelozenia(sl.w).find(p => p.w === w) || { q: 1 }).q) * 10) / 10) + ' ' + _t('obr/min');
  if (sl && sam && zwolnienie > 1.05) { const d = document.createElement('div'); d.className = 'mw'; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = _t('Pokaz zwolniony'); s.textContent = liczba(Math.round(zwolnienie * 10) / 10) + '×'; d.append(b, s); l.append(d); }
  const wszystkie = mech.przelozenia(w).sort((a, b) => (b.w === w) - (a.w === w)), dzwignie = wszystkie.filter(x => x.razem && x.w !== w);
  for (const x of wszystkie.filter(x => !(x.razem && x.w !== w))) {
    const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
    d.className = 'mw' + (x.w === w ? ' ty' : ''); b.textContent = nazwyWirnika(x.w); s.textContent = sl && x.q != null ? obr(x.q) : x.w === w ? _t(chwycony ? 'ruszasz tym' : 'to się rusza') : x.q != null ? predkosc(x.q) : x.mm != null ? liczba(x.mm) + ' ' + _t('mm na obrót') : _t('rusza się razem'); d.append(b, s); l.append(d);
  }
  if (dzwignie.length) { const d = document.createElement('div'), b = document.createElement('b'), sp = document.createElement('span'); d.className = 'mw'; b.textContent = _ile(dzwignie.length, 'część na dźwigniach', 'części na dźwigniach', 'części na dźwigniach'); sp.textContent = _t('rusza się razem'); d.append(b, sp); l.append(d); }
}
function krecO(w, delta) {
  if (!mech.krec(w, w.rodzaj === 'przesuw' ? delta * 0.5 : delta)) {
    if (!krecO.mowil) {
      krecO.mowil = true;
      const czemu = mech.zablokowana(w) ? 'Ten mechanizm jest zablokowany — zobacz czerwone części' : mech.zaSlimakiem(w) ? 'Ślimak hamuje: da się nim kręcić, ale zębatka nim nie pokręci' : null;
      if (czemu) { zagraj($('#glowny'), 'nie'); toast(_t(czemu)); }
    }
    pokaz(); return false;
  }
  pokaz(); return true;
}
// który wirnik napędza całość: ostatnio ruszany, silnik, korba albo oś poruszająca najwięcej części
function wyborNapedu() {
  const wszystkie = [...mech.wirniki.values()], moze = x => !mech.zablokowana(x) && !mech.zaSlimakiem(x);
  const ile = x => mech.zespol(x).length + mech.grupa(x).length + (model.el(x.el.rodzic) && model.czesc(model.el(x.el.rodzic)).silnik ? 1000 : 0);   // silnik napędza pierwszy
  return (ostatni && mech.wirniki.get(ostatni.id)) || wszystkie.filter(moze).sort((a, b) => (b.czlonkowie.some(id => model.el(id).typ === 'korba') - a.czlonkowie.some(id => model.el(id).typ === 'korba')) || ile(b) - ile(a) || (a.luzny - b.luzny))[0] || wszystkie[0] || null;
}
// Silniki w modelu: [{ el, w, v, obroty }] — w: wirnik osi w wyjściu silnika, v: prędkość w stopniach na sekundę
// (ze znakiem; 0 — wyłączony), obroty: obroty na minutę. Prędkość wynika z przepisu silnika i jego ustawień
// („Kierunek”, „Moc”). Dwa silniki na jednym układzie zębatek liczą się jak jeden (pierwszy).
// Gaz: ile mocy dają silniki (procent). Jedna stała, raczej wolna prędkość, bez wyboru (Michał, 3.12.2026);
// zmienia ją tylko polecenie sprawdzianów.
// Prędkość silników (Michał, 3.12.2026: „chcę większy zakres prędkości, wywalmy żółwia, dajmy symbole szybciej/wolniej”):
// stopnie mocy w procentach; najniższe to zwolnione tempo, w którym dobrze widać zęby. Start: 10%.
const PREDKOSCI = [2, 5, 10, 20, 40, 70, 100];
const GAZ_STALY = 10;
let gaz = GAZ_STALY;
// Do tyłu (Michał, 4.12.2026: „potrzebujemy przełącznika jazdy przód / tył”): wszystkie silniki kręcą w drugą stronę
// (w Jedź i przy Start w Buduj); zabawkę bez silnika popycha w drugą stronę. Zmiana w trakcie jazdy działa od razu.
let wstecz = false;
function przelaczTyl() {
  wstecz = !wstecz; zagraj($('#tylBtn'), wstecz ? 'wlacz' : 'wylacz'); ustawGaz();
  if (jazda && jazda.zabawka) jazda.zabawka = -jazda.zabawka;
  if (sam && tryb === 'buduj') { krecSam(false); krecSam('cicho'); }
  glowny();
}
function zmienPredkosc(o) {
  const i = PREDKOSCI.indexOf(gaz), j = Math.max(0, Math.min(PREDKOSCI.length - 1, (i < 0 ? 2 : i) + o)), b = $(o < 0 ? '#wolniejBtn' : '#szybciejBtn');
  if (PREDKOSCI[j] === gaz) { zagraj(b, 'nie'); return; }
  gaz = PREDKOSCI[j]; zagraj(b, 'tak'); ustawGaz();
  if (sam && tryb === 'buduj') { krecSam(false); krecSam('cicho'); }   // ruch w Buduj od razu w nowym tempie
  glowny();
}
function silniki() {
  const out = [], grupy = new Set();
  if (!model.zasilany()) return out;   // bez skrzynki baterii silnik stoi
  for (const e of model.elementy) {
    const c = model.czesc(e); if (!c || !c.silnik || !model.silnikTrzyma(e)) continue;   // silnik wiszący na samej osi niczego nie napędza
    const os = model.osSilnika(e), w = os && mech.wirniki.get(os.id);   // oś w wyjściu silnika albo przechodząca przez nie
    if (!w || grupy.has(w.grupa)) continue; grupy.add(w.grupa);
    const par = model.parametry(e); let obroty = 300; try { obroty = wartoscCzesci(kat, c, par, typeof c.silnik === 'object' ? c.silnik.obroty : 300); } catch (err) {}
    // prędkość wszystkich silników ustawia „gaz” (guziki w Jedź), od najmniejszych obrotów; moc w przepisie zostaje w pliku
    const kier = (par.bieg === 'tyl' ? -1 : par.bieg === 'stop' ? 0 : 1) * (wstecz ? -1 : 1), moc = gaz / 100;
    out.push({ el: e, w, obroty: obroty * moc * kier, v: obroty * 6 * moc * kier });
  }
  return out;
}
// Koła kręcą się zawsze: gdy główny napęd rusza czymś innym (silnik na wierzchu, ręce), osie z kołami dostają własny.
function napedKol(glowny) {
  const w = [...mech.wirniki.values()].find(x => x.rodzaj === 'obrot' && x.czlonkowie.some(id => model.parami(model.el(id).typ)));
  return w && (!glowny || (w.grupa !== glowny.grupa && w.zespol !== glowny.zespol)) && !mech.zablokowana(w) && !mech.zaSlimakiem(w) ? { w, v: predkoscNapedu(w) } : null;
}
// prędkość napędu: najszybsza część w grupie robi najwyżej jeden obrót na sekundę
const predkoscNapedu = w => 300 / Math.max(1, ...mech.przelozenia(w).map(x => Math.abs(x.q || 0)));

/* ---------- tryb „Jedź”: maszyna na torze z przeszkodami ---------- */
let jazda = null, jRaf = 0, jT = 0, jTor = store.get('tor') || 'schody';
// Pętla zabawy (polecenie Michała, 4.12.2026): wybierz maszynę → jedź po torze → gwiazdki za drogę (30 cm, 1 m, 2 m)
// → gdy się nie udało, podpowiedź, co poprawić, i jeden guzik z powrotem do budowania. Rekord maszyny na każdym torze
// zostaje w pamięci programu. Droga liczona od miejsca startu, w jednostkach LDraw (0,4 mm).
const GWIAZDKI = [750, 2500, 5000];   // 30 cm, 1 m, 2 m: pierwsza osiągalna także dla maszyn kroczących (pomiar 4.12.2026)
let jX0 = 0, jMax = 0, jGwiazd = 0, jRada = null, jDrogaTxt = '';
const kluczRekordu = () => (plik ? plik.name : nazwaWlasna || '') + '|' + jTor;
const rekordy = () => { try { return JSON.parse(store.get('rekordy', '{}')) || {}; } catch (e) { return {}; } };
const metry = d => liczba(Math.floor(d * 0.004) / 10) + ' m';   // jednostki LDraw → metry, w dół do 10 cm
const GW_SVG = 'M12 2.8l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z';
function wynikPokaz(v) {
  $('#jWynik').hidden = !v; if (!v) return;
  const g = $('#jGw'); g.textContent = ''; g.setAttribute('aria-label', jGwiazd + ' / 3');
  for (let i = 0; i < 3; i++) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', GW_SVG); s.append(p); s.classList.toggle('on', i < jGwiazd); g.append(s); }
  jDrogaTxt = metry(jMax); $('#jDroga').textContent = jDrogaTxt;
  const r = rekordy()[kluczRekordu()] || 0; $('#jRekord').textContent = r >= 250 ? _t('rekord') + ' ' + metry(r) : '';
  $('#jRada').hidden = $('#jPopraw').hidden = !jRada; $('#jRada').textContent = jRada ? _t(jRada) : '';
}
// rekord zapisujemy przy każdych kolejnych 10 cm (i przy gwiazdce), więc zostaje też po wyjściu z Jedź
function zapiszRekord() { const r = rekordy(), k = kluczRekordu(); if ((r[k] || 0) < jMax) { r[k] = Math.round(jMax); store.set('rekordy', JSON.stringify(r)); if (jMax >= 250) $('#jRekord').textContent = _t('rekord') + ' ' + metry(jMax); } }
function wynikStart(zostawRade) { jX0 = jazda ? jazda.s.x : 0; jMax = 0; jGwiazd = 0; if (!zostawRade) jRada = null; wynikPokaz(true); }
// podpowiedź: co w maszynie zmienić, żeby się udało (zwykłe słowa, bez żargonu)
const RADY = {
  bok: 'Przewraca się na bok. Rozstaw koła szerzej albo przypnij baterię niżej.',
  przod: 'Staje dęba. Zrób maszynę dłuższą albo przesuń ciężar do przodu.',
  utknela: 'Utknęła. Daj większe koła albo zawieszenie z amortyzatorem.',
  dziura: 'Wpadła w dziurę. Zrób maszynę dłuższą albo daj większe koła.',
};
function wynikKrok(stan) {
  if (!jazda) return;
  const d = Math.abs(jazda.s.x - jX0); if (d > jMax) jMax = d;
  const g = GWIAZDKI.filter(x => jMax >= x).length;
  if (g > jGwiazd) {
    jGwiazd = g; zapiszRekord();
    wynikPokaz(true); const s = $('#jGw').children[g - 1]; if (s) s.classList.add('nowa');
  } else if (metry(jMax) !== jDrogaTxt) { jDrogaTxt = metry(jMax); $('#jDroga').textContent = jDrogaTxt; zapiszRekord(); }
  // nad dziurą (pod maszyną nie ma toru) każda wywrotka to wpadnięcie w dziurę
  let rada = null; const nadDziura = jazda.poziom(jazda.s.x) === -Infinity, wywrotka = Math.abs(jazda.s.roll) > 1.2 || Math.abs(jazda.s.kat) > 1.3;
  if (stan === 'spadla' || (nadDziura && (wywrotka || stan === 'utknela'))) rada = RADY.dziura; else if (Math.abs(jazda.s.roll) > 1.2) rada = RADY.bok; else if (Math.abs(jazda.s.kat) > 1.3) rada = RADY.przod; else if (stan === 'utknela') rada = RADY.utknela;
  if (rada && !jRada) { jRada = rada; wynikPokaz(true); }
}
$('#jPopraw').onclick = () => { zagraj($('#jPopraw'), 'tak'); ustawTryb('buduj'); };
function jazdaRysuj(bezKamery) { if (jazda) viewer.pokaz(model, null, [], { poza: jazda.poza(), bezKamery }); }
function jazdaStart(zostawRade) {
  cancelAnimationFrame(jRaf); jRaf = 0; mech.przelicz();
  const sl = silniki().filter(x => x.v && !mech.zablokowana(x.w)), maSilnik = model.elementy.some(e => { const c = model.czesc(e); return !!(c && c.silnik); });
  // maszyna z silnikiem rusza się tylko tym, co kręci silnik (z prawdziwymi obrotami); bez silnika koła kręcą się same
  if (maSilnik && model.zasilany()) jazda = new Jazda(model, mech, jTor, sl[0] ? sl[0].w : null, sl[0] ? sl[0].v : 0, sl.slice(1).map(x => ({ w: x.w, v: x.v })));
  else {   // bez silnika: zabawka — stoi, a główny guzik ją popycha (koła się toczą, maszyna powoli zwalnia)
    const kola = napedKol(null); jazda = new Jazda(model, mech, jTor, kola ? kola.w : null, 0, []); jazda.jakoZabawka(kola ? kola.v * 1.6 * (wstecz ? -1 : 1) : 0);
    if (!kola) toast(_t(maSilnik ? 'Silnik potrzebuje baterii. Przypnij pojemnik na baterie z półki „Silnik”.' : 'Bez silnika i bez kół maszyna sama nie pojedzie.'));
  }
  if (maSilnik && silnikBezRoboty(model, mech)) toast(_t('Silnik niczego nie napędza. Przypnij go do ramy i połącz z kołami.'));
  viewer.pokazTor(jazda.pudla); jazdaRysuj(true); viewer.moved = false; viewer.fit(true); viewer.oddal(1.3);   // trochę szerszy kadr: widać tor przed maszyną
  wynikStart(zostawRade);
  jazdaRuch(true);
}
function jazdaRuch(v) {
  cancelAnimationFrame(jRaf); jRaf = 0; viewer.ruch(!!(v && jazda));
  if (v && jazda) { jT = performance.now(); const krok = t => {
    const stan = jazda.krok((t - jT) / 1000 * tempo); jT = t;
    if (jazda.nowyTor) viewer.pokazTor(jazda.pudla);   // tor dokłada się w miarę jazdy
    jazdaRysuj(); wynikKrok(stan);
    if (jazda.zabawka && jazda.spoczynek()) { jRaf = 0; viewer.ruch(false); glowny(); return; }   // zabawka stoi: nie rysujemy, czekamy na „Popchnij”
    // jazda się nie zatrzymuje (Michał, 3.12.2026): maszyna mocuje się z przeszkodą, może się przewrócić;
    // od nowa zaczyna dopiero, gdy wypadnie z toru
    if (stan === 'utknela') jazda.stan = null;
    else if (stan) { toast(_t('Maszyna wypadła z toru — jedzie od nowa.')); jazdaStart(true); return; }
    jRaf = requestAnimationFrame(krok);
  }; jRaf = requestAnimationFrame(krok); }
  glowny();
}
function trybJedz(v) {
  $('#mechPanel').hidden = !v; $('#jTor').hidden = $('#jOdNowa').hidden = !v; $('#mLista').hidden = v;
  $('#mNazwa').textContent = _t(v ? 'Jedź' : 'Ruch');
  if (!v) { jazdaRuch(false); jazda = null; wynikPokaz(false); viewer.pokazTor(null); viewer.moved = false;   // po jeździe widok wraca na maszynę (kamera odjechała za nią)
    $('#mOpis').hidden = false; $('#mechPanel').classList.remove('jedz'); return; }
  const seg = $('#jTor'); seg.textContent = ''; seg.setAttribute('aria-label', _t('Tor'));
  for (const [id, t] of Object.entries(TORY)) { const b = document.createElement('button'); b.append(ikona(t.ikona)); b.dataset.tip = t.nazwa; b.setAttribute('aria-label', _t(t.nazwa)); b.classList.toggle('on', id === jTor); b.setAttribute('aria-pressed', String(id === jTor)); b.onclick = () => { jTor = id; store.set('tor', id); trybJedz(true); }; seg.append(b); }
  segInit(seg);
  $('#mOstrz').textContent = ''; $('#mIle').textContent = '';
  $('#mOpis').textContent = ''; $('#mOpis').hidden = true; $('#mechPanel').classList.add('jedz');
  jazdaStart();
}
$('#jOdNowa').onclick = () => { if (tryb === 'jedz') jazdaStart(); };
// nowy gaz w trakcie jazdy: silniki kręcą się od razu szybciej albo wolniej (te same, w tej samej kolejności co przy starcie)
function ustawGaz() {
  if (!jazda || jazda.zabawka !== undefined) return;   // zabawka (także bez kół: 0) nie ma silników do zmiany
  const sl = silniki().filter(x => x.v && !mech.zablokowana(x.w)); if (!sl.length) return;
  jazda.predkosc = sl[0].v; jazda.dodatkowe = sl.slice(1).map(x => ({ w: x.w, v: x.v }));
}

// zwolnienie pokazu w „Pokręć”: prawdziwe silniki kręcą się za szybko, żeby było widać zęby — najszybsza część robi
// najwyżej półtora obrotu na sekundę
let zwolnienie = 1;
// tempo czasu: zostało dla sprawdzianów (żółw usunięty — zwolnienie daje najniższa prędkość silników)
let tempo = 1;
function krecSilniki() {
  const sl = silniki().filter(x => x.v && !mech.zablokowana(x.w) && !mech.zaSlimakiem(x.w)); if (!sl.length) return false;
  let naj = 0; for (const x of sl) for (const p of mech.przelozenia(x.w)) if (p.q != null) naj = Math.max(naj, Math.abs(x.v * p.q));
  zwolnienie = Math.max(1, naj / 540); ostatni = sl[0].w; krecO.mowil = false; samT = performance.now();
  const kola = sl.some(x => x.w.czlonkowie.some(id => model.parami(model.el(id).typ))) ? null : napedKol(sl[0].w), kier = sl.map(() => 1); let stoja = 0;
  const krok = t => {
    const dt = Math.min(0.05, (t - samT) / 1000) * tempo; samT = t; let ruszyl = false;
    if (kola && !sl.some(x => x.w.grupa === kola.w.grupa)) mech.krec(kola.w, kola.v * dt);
    sl.forEach((x, i) => { if (mech.krec(x.w, x.v / zwolnienie * dt * kier[i])) ruszyl = true; else kier[i] = -kier[i]; });   // na końcu ruchu silnik zawraca
    stoja = ruszyl ? 0 : stoja + 1; pokaz();
    if (stoja > 6) { sam = 0; viewer.ruch(false); glowny(); return; }
    sam = requestAnimationFrame(krok);
  };
  sam = requestAnimationFrame(krok); viewer.ruch(true); glowny(); odswiezReszte(); return true;
}
function krecSam(v) {
  cancelAnimationFrame(sam); const szedl = !!sam; sam = 0; zwolnienie = 1; viewer.ruch(false); if (!v) { glowny(); if (szedl && tryb === 'buduj') { $('#mechPanel').hidden = true; pokaz(); } return; }
  if (krecSilniki()) return;   // maszyna z silnikami: kręcą wszystkie naraz, każdy swoją osią
  // bez silnika nic nie kręci się samo: maszynę porusza ręka (chwyć korbę albo dowolną ruchomą część i przeciągnij)
  if (v !== 'cicho') { zagraj($('#glowny'), 'nie'); toast(_t(mech.wirniki.size ? 'Bez silnika maszyna rusza, gdy nią kręcisz — chwyć korbę albo pokrętło myszą.' : 'Nic się tu jeszcze nie rusza')); }
  glowny();
}
function trybKrec(v) {
  chwycony = najechany = null; krecStoi = false; krecSam(false);
  if (!viewer) return;
  viewer.onChwyt = v ? id => { if (reka || spinam) return null; const w = mech.wirnik(id); if (!w) return null; krecSam(false); chwycony = ostatni = w; krecO.mowil = false; pokaz(); mechPanel(); return { p: w.p, n: w.os }; } : null;
  viewer.onKrec = v ? d => { if (chwycony) krecO(chwycony, d); } : null;
  viewer.onPusc = v ? () => { chwycony = null; pokaz(); odswiezReszte(); } : null;
  viewer.onNajazd = v ? id => { const w = id != null && !reka && !spinam ? mech.wirnik(id) : null; najechany = w; return !!w; } : null;
}

/* ---------- tryby: Buduj i Do druku ---------- */
let tryb = 'buduj';
let nazwaWlasna = null;   // nazwa gotowego modelu, dopóki nie zostanie zapisany pod własną
const nazwaModelu = () => (plik ? plik.name.replace(/\.klocki$/i, '') : nazwaWlasna ? _t(nazwaWlasna) : _t('Nowy model'));
const druk = drukOkno({ model, kat, bryly, viewer, api, store, nazwaModelu, poZmianie: () => licznik() });
const IKONY = { losuj: 'M4.5 2.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM5.6 5.6h.01M10.4 10.4h.01M8 8h.01', zapisz: 'M8 2.5v7.5M4.8 7 8 10.2 11.2 7M3 13.5h10', krec: 'M5 3.5v9l7.5-4.5z', stop: 'M4.5 4.5h7v7h-7z', pchnij: 'M2 8h7M6.5 5.5 9 8l-2.5 2.5M11.5 3.5v9M14 5v6' };
// główne działanie trybu (pomarańczowy przycisk w pastylce)
function silBtnStan() {
  // przełącznik „Silnik” wyłączony (dwie bazy, 3.12.2026): nie liczymy dla niego miejsc
  $('#silBtn').hidden = true;
}
function glowny() {
  const b = $('#glowny'), d = tryb === 'druk' ? { t: 'Zapisz 3MF', i: IKONY.zapisz } : tryb === 'jedz' ? (jazda && jazda.zabawka ? { t: 'Popchnij', i: IKONY.pchnij } : jRaf ? { t: 'Stop', i: IKONY.stop } : { t: 'Jedź', i: IKONY.krec }) : sam ? { t: 'Stop', i: IKONY.stop } : silniki().some(x => x.v) ? { t: 'Start', i: IKONY.krec } : null;   // Start jest tylko w maszynie z silnikiem
  // bez silnika Start jest wyszarzony (nie znika — pasek ma zawsze tę samą szerokość); maszynę kręci się wtedy korbą
  b.hidden = $('#psep').hidden = false; b.disabled = !d; b.classList.toggle('wyl', !d);
  if (!d) b.dataset.tip = _t(model.bezBaterii().length ? 'Silnik potrzebuje baterii. Przypnij pojemnik na baterie z półki „Silnik”.' : 'Bez silnika maszyna rusza, gdy nią kręcisz — chwyć korbę albo pokrętło myszą.'); else delete b.dataset.tip;
  // w „Pokręć” i „Jedź” główny przycisk rusza maszynę, więc losowanie ma obok własny, mały
  // kostka obok „Maszyny”: nowa losowa maszyna w Buduj i w Jedź (w druku i w galerii schowana)
  // wolniej / szybciej: tylko gdy silnik naprawdę coś kręci (w druku schowane, ale trzymają miejsce)
  { const sl = (tryb === 'buduj' || tryb === 'jedz') && !galeriaOtwarta && silniki().length > 0, k = PREDKOSCI.indexOf(gaz);
    for (const [id, kon, napis] of [['#wolniejBtn', 0, 'Wolniej'], ['#szybciejBtn', PREDKOSCI.length - 1, 'Szybciej']]) { const b = $(id); b.hidden = !sl; b.classList.toggle('wyl', k === kon); b.setAttribute('aria-label', _t(napis) + ' · ' + gaz + '%'); b.dataset.tip2 = gaz + '%'; }
    // do tyłu: gdy coś kręci silnik, a w Jedź także zabawkę bez silnika (popychaną)
    const tb = $('#tylBtn'); tb.hidden = !(sl || (tryb === 'jedz' && !galeriaOtwarta && jazda && jazda.zabawka)); tb.classList.toggle('on', wstecz); tb.setAttribute('aria-pressed', String(wstecz)); tb.setAttribute('aria-label', _t('Do tyłu')); }
  const lb = $('#losBtn'); lb.hidden = !(tryb === 'buduj' || tryb === 'jedz') || galeriaOtwarta; lb.setAttribute('aria-label', _t('Losuj maszynę'));
  silBtnStan();
  const dd = d || { t: 'Start', i: IKONY.krec };
  b.querySelector('span').textContent = _t(dd.t);
  const s0 = b.querySelector('svg'); s0.textContent = ''; const p0 = document.createElementNS(SVGNS, 'path'); p0.setAttribute('d', dd.i); s0.append(p0);
  if (!d) return;
  b.querySelector('span').textContent = _t(d.t);
  const s = b.querySelector('svg'); s.textContent = ''; const p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', d.i); s.append(p);
}
$('#losBtn').onclick = () => losujModel();
// Przełącznik „Silnik”: zdejmuje silnik przypięty do ramy albo zakłada go na oś napędową — tam, gdzie się mieści,
// nic nie koliduje w całym obrocie i silnik naprawdę coś napędza (w maszynie z kołami: koła).
// Szukanie miejsca odbywa się na kopii modelu; wynik pamiętamy do następnej zmiany modelu (pyta o niego też guzik).
let silPam = { klucz: '', po: null };
function miejsceNaSilnik() {
  const przed = model.doPliku(), klucz = JSON.stringify(przed.elementy) + JSON.stringify(przed.polaczenia || []); if (silPam.klucz === klucz) return silPam.po;
  let po = null;
  try {
    const m2 = new Model(kat); m2.scisle = true; m2.zPliku(JSON.parse(JSON.stringify(przed))); const me = new Mechanika(m2); me.przelicz();
    // najpierw osie, które kręcą najwięcej (napęd całej maszyny), potem te z mniejszą liczbą części
    const osie = m2.osieNaSilnik().map(o => ({ id: o.id, w: me.wirniki.get(o.id) })).filter(x => x.w).map(x => ({ id: x.id, waga: me.grupa(x.w).length + me.zespol(x.w).length, dzieci: m2.dzieci(x.id).length })).sort((a, b) => b.waga - a.waga || a.dzieci - b.dzieci).slice(0, 8);
    for (const { id } of osie) {
      const e = m2.silnikNaOs(m2.el(id), { rozmiar: 'sredni', moc: 30 });
      if (e) { const m3 = new Mechanika(m2); m3.przelicz(); if (!silnikBezRoboty(m2, m3) && sprawna(m2)) { new Mechanika(m2).przelicz(); po = m2.doPliku(); break; } }
      m2.zPliku(JSON.parse(JSON.stringify(przed)));
    }
  } catch (e) { po = null; }
  silPam = { klucz, po }; return po;
}
function przelaczSilnik() {
  if (model.mozePrzelaczycNaped()) { zmien(() => { model.przelaczNaped(); zaz = null; }, true); return true; }
  const zdejm = model.elementy.filter(e => model.silnikZdejmowalny(e));
  if (zdejm.length) { zmien(() => { for (const e of zdejm) model.usun(e.id); zaz = null; }, true); return true; }
  if (model.elementy.some(e => model.czesc(e).silnik)) return false;
  const po = miejsceNaSilnik(); if (!po) return false;
  zmien(() => { model.zPliku(JSON.parse(JSON.stringify(po))); zaz = null; }, true); return true;
}
$('#tylBtn').onclick = przelaczTyl;
$('#wolniejBtn').onclick = () => zmienPredkosc(-1);
$('#szybciejBtn').onclick = () => zmienPredkosc(1);
$('#silBtn').onclick = () => { if (przelaczSilnik()) zagraj($('#silBtn'), 'tak'); else { zagraj($('#silBtn'), 'nie'); toast(_t('W tej maszynie nie ma gdzie przypiąć silnika.')); } };
$('#glowny').onclick = () => { if (tryb === 'druk') kolej(() => druk.zapisz3mf($('#glowny'))); else if (tryb === 'jedz') { if (jazda && jazda.stan) jazdaStart(); else if (jazda && jazda.zabawka) { jazda.popchnij(); if (!jRaf) jazdaRuch(true); } else jazdaRuch(!jRaf); } else krecSam(!sam); };
// Losuj: nowy dziwny pojazd w miejsce obecnego (da się cofnąć)
// Otwarty plik jest od losowego pojazdu odpinany (po pytaniu o niezapisane zmiany), żeby „Zapisz” go nie nadpisało.
// Losowana maszyna pochodzi z biblioteki sprawdzonych maszyn (katalog/losowe.json — każda przeszła dokładny przegląd
// kolizji i próbę jazdy; buduje ją scripts/przeglad-kolizji.mjs --biblioteka). Bez biblioteki losuje generator.
let losowe = null, ostatniLos = -1;
const zapasLos = {};
async function losowaMaszyna(ziarno, rodzaj) {
  if (!losowe) { try { const r = await fetch('katalog/losowe.json'); losowe = r.ok ? await r.json() : []; } catch (e) { losowe = []; } if (!Array.isArray(losowe)) losowe = [];
    // bezpiecznik: maszyna z silnikiem, który niczego nie napędza, nie trafia do losowania, nawet gdy jest w bibliotece
    losowe = losowe.filter(d => { try { const m2 = new Model(kat); m2.zPliku(d); const me = new Mechanika(m2); me.przelicz(); return !silnikBezRoboty(m2, me); } catch (e) { return false; } }); }
  if (!losowe.length) return losuj(kat, ziarno);
  // losowanie z jednej grupy (jeżdżą, chodzą, pracują w miejscu) albo ze wszystkich; bez powtórki pod rząd;
  // numer (w sprawdzianach) wybiera zawsze tę samą
  // losuje z wybranej bazy (na korbę / na baterię); gdy biblioteka nie ma jeszcze maszyn tej bazy — z gotowych modeli
  let zb = losowe.filter(zBazy);
  if (!zb.length) zb = zapasLos[baza] || (zapasLos[baza] = (await Promise.all(kat.modele.filter(zBazy).map(async x => { try { const d = await (await fetch('katalog/modele/' + x.id + '.klocki')).json(); d.rodzaj = x.rodzaj; d.zasilanie = x.zasilanie; return d; } catch (e) { return null; } }))).filter(Boolean));
  if (!zb.length) return baza === 'korba' ? losuj(kat, ziarno) : null;
  const pula = rodzaj && zb.some(d => d.rodzaj === rodzaj) ? zb.filter(d => d.rodzaj === rodzaj) : zb, bez = pula.length > 1 ? pula.filter(d => d !== ostatniLos) : pula;
  ostatniLos = ziarno != null ? pula[Math.abs(Math.round(ziarno)) % pula.length] : bez[Math.floor(Math.random() * bez.length)];
  return ostatniLos;
}
const losujModel = (ziarno, rodzaj) => kolej(async () => {
  if (plik && !(await pytaj())) return false;
  ustawReke(null);
  const dane = await losowaMaszyna(ziarno, rodzaj); if (!dane) return false;
  galeriaOtwarta = false;   // wylosowana maszyna od razu widoczna (galeria nad modelem się zamyka)
  zmien(() => { model.zPliku(JSON.parse(JSON.stringify(dane))); zaz = null; }, true);
  if (plik) { plik = null; zapisany = false; api.fileCurrent(null); }
  nazwaWlasna = null; tytul(); sesja();   // wylosowany pojazd nie nosi nazwy poprzedniego modelu
  if (viewer) { viewer.moved = false; pokaz(); }
  if (tryb === 'buduj' && mech.wirniki.size) krecSam('cicho');   // nowa maszyna z silnikiem od razu w ruchu
  return true;
});
let tryb0 = 'buduj';
function ustawTryb(m) {
  if (m === 'krec') { if (tryb !== 'buduj') ustawTryb('buduj'); if (mech.wirniki.size) krecSam('cicho'); return; }   // dawny tryb „Pokręć”: ruch jest teraz w „Buduj”
  if (m === tryb || !viewer) return;
  if (m === 'jedz' && !model.elementy.length) { toast(_t('Najpierw wybierz maszynę.')); return; }   // nie ma czym jechać
  tryb = m; closeMenu(); if (m !== 'buduj') galeriaOtwarta = false;
  for (const b of $('#tryby').querySelectorAll('button')) { b.classList.toggle('on', b.dataset.m === m); b.setAttribute('aria-pressed', String(b.dataset.m === m)); }
  const byl = tryb0; tryb0 = m;
  if (byl === 'druk') druk.wyjdz();
  if (byl === 'buduj') trybKrec(false);
  if (byl === 'jedz') trybJedz(false);
  if (m !== 'buduj') { otworzSzuflade(null); reka = null; ustawReke(null); }
  $('#polka').hidden = m !== 'buduj'; if (m !== 'buduj') { $('#panel').hidden = true; $('#pusto').hidden = true; }
  if (m === 'druk') druk.wejdz();
  if (m === 'buduj') trybKrec(true);
  if (m !== 'jedz' && m !== 'buduj') $('#mechPanel').hidden = true;
  glowny(); odswiez();
}
$('#tryby').onclick = e => { const b = e.target.closest('button'); if (b) ustawTryb(b.dataset.m); };
function odswiez() {
  if (zaz != null && !model.el(zaz)) zaz = null;
  if (sam) krecSam(false);   // model się zmienił: ruch staje, żeby nie kręcić czymś, czego już nie ma
  spinam = null; mech.przelicz(); krecStoi = false; chwycony = najechany = null;
  if (tryb === 'jedz' && viewer && !model.elementy.length) { ustawTryb('buduj'); return; }   // pusty model na torze: wracamy do galerii
  if (tryb === 'jedz' && viewer) { trybJedz(true); odswiezReszte(); return; }   // inny model na torze: jazda od nowa
  if (reka && model.elementy.length && !miejscaReki().length) { reka = null; ustawReke(null); return odswiezReszte(); }
  pokaz(); odswiezReszte();
}
function odswiezReszte() {
  tytul(); licznik(); glowny(); silBtnStan();   // Start zależy od tego, czy maszyna ma silnik
  if (tryb === 'druk') { druk.odswiez(); return; }
  if (tryb === 'jedz') return;
  panel();
  // nic nie zaznaczone, a maszyna się rusza albo ktoś nią kręci: panel ruchu (co z czym i jak szybko)
  const ruch = zaz == null && (!!sam || !!chwycony); $('#mechPanel').hidden = !ruch; if (ruch) { $('#mNazwa').textContent = _t('Ruch'); $('#jTor').hidden = $('#jOdNowa').hidden = true; $('#mLista').hidden = false; mechPanel(); }
  const pusto = (model.elementy.length === 0 && !reka && !odZera) || galeriaOtwarta; if (pusto) galeria(); $('#pusto').hidden = !pusto; if (pusto) dopasujGalerie();
  document.body.classList.toggle('galeria', pusto && tryb === 'buduj');   // ekran startowy: tylko galeria, bez półki i paska
  $('#pusto').classList.toggle('nad', pusto && model.elementy.length > 0); $('#polka').hidden = galeriaOtwarta; if (galeriaOtwarta) $('#panel').hidden = $('#mechPanel').hidden = true; $('#nowyBtn').classList.toggle('on', galeriaOtwarta && model.elementy.length > 0);
}
function licznik() {
  if (tryb !== 'druk') { $('#licznik').textContent = ''; return; }   // liczba części ma znaczenie przy druku
  const n = czesciowe().length, l = model.elementy.length - n, d = druk.stan();
  $('#licznik').textContent = !n ? '' : _ile(n, 'element', 'elementy', 'elementów') + (tryb === 'druk' ? (d.gotowe && d.plyt ? ' · ' + _ile(d.plyt, 'płyta', 'płyty', 'płyt') : '') : l ? ' · ' + _ile(l, 'łącznik', 'łączniki', 'łączników') : '');
}
function tytul() {
  const n = nazwaModelu();
  $('#nazwa').textContent = n; document.title = n + ' — Klocki';
  // model bez pliku (nowy, gotowy, wylosowany) nie udaje zapisanego
  // niezapisane zmiany: mała kropka przy nazwie (podpowiedź mówi, co znaczy)
  const nz = !(!model.elementy.length && !plik) && !zapisany; $('#stan').textContent = ''; $('#stan').classList.toggle('kropka', nz); if (nz) $('#stan').dataset.tip = _t('niezapisany'); else delete $('#stan').dataset.tip;
}
// wszystko, przed czym program ostrzega przy tej części: zgubione miejsce, kolizja, rozmiar stołu, zablokowane zębatki
const ostrzezenia = el => [...model.uklad().get(el.id).ostrzezenia, ...(model.uwagi().get(el.id) || []), ...(model.bezBaterii().includes(el.id) ? ['Silnik potrzebuje baterii. Przypnij pojemnik na baterie z półki „Silnik”.'] : []), ...(mech.konflikty.some(k => k.rodzaj !== 'spiecie' && k.ids.includes(el.id)) ? ['Ta zębatka blokuje się z inną albo w nią wchodzi.'] : []), ...(mech.konflikty.some(k => k.rodzaj === 'spiecie' && k.ids.includes(el.id)) ? ['Ta część jest spięta z inną, ale ich otwory się nie spotykają.'] : [])];
const wartosc = (p, v) => (p.typ === 'moduly' ? (v * 8) + ' mm' : p.typ === 'pol' ? (v * 4) + ' mm' : p.typ === 'mm' ? v + ' mm' : String(v));
function panel() {
  const el = zaz != null && model.el(zaz), pan = $('#panel');
  pan.hidden = !el; if (!el) return;
  const c = model.czesc(el), lista = czesciowe();
  $('#pNazwa').textContent = _t(c.nazwa) + (el.para != null ? ' ×2' : '');
  $('#pNr').textContent = c.pochodzenie === 'lego' ? _t('z pudła LEGO') : String(lista.indexOf(el) + 1).padStart(2, '0') + ' / ' + String(lista.length).padStart(2, '0');
  const o = $('#pOstrz'); o.textContent = '';
  for (const t of ostrzezenia(el)) { const d = document.createElement('div'); d.className = 'ostrz'; d.textContent = _t(t); o.append(d); }
  const pp = $('#pParam'); pp.textContent = '';
  const par = model.parametry(el);
  for (const p of c.parametry) {
    if (c.silnik && p.id === 'moc') continue;   // prędkością silników rządzą guziki wolniej / szybciej
    const w = document.createElement('div'); w.className = 'prm';
    if (p.typ === 'lista') {
      const r1 = document.createElement('div'), lab = document.createElement('span'); r1.className = 'r1'; lab.className = 'lab'; lab.textContent = _t(p.nazwa); r1.append(lab);
      const wiele = p.opcje.length > 3, s = document.createElement('div'); s.className = 'seg' + (wiele ? ' wiele' : ''); s.setAttribute('role', 'group'); s.setAttribute('aria-label', _t(p.nazwa));
      for (const op of p.opcje) {
        const b = document.createElement('button'); b.textContent = _t(op.nazwa); b.classList.toggle('on', par[p.id] === op.id); b.setAttribute('aria-pressed', String(par[p.id] === op.id));
        b.onclick = () => zmien(() => model.ustawParametr(el, p.id, op.id)); s.append(b);
      }
      w.append(r1, s); pp.append(w); if (!wiele) segInit(s); continue;
    }
    const r1 = document.createElement('div'), lab = document.createElement('span'), val = document.createElement('span');
    r1.className = 'r1'; lab.className = 'lab'; val.className = 'val'; lab.textContent = _t(p.nazwa); val.textContent = wartosc(p, par[p.id]); r1.append(lab, val);
    w.append(r1, paski(el, p, par[p.id], val)); pp.append(w);
  }
  const pa = $('#pActs'); pa.textContent = '';
  if (el.rodzic != null) {   // strzałki: przesuń o otwór
    const w = document.createElement('div'), lab = document.createElement('span'), g = document.createElement('div');
    w.className = 'przes'; lab.className = 'lab'; lab.textContent = _t('Przesuń o otwór'); g.className = 'strz'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', _t('Przesuń o otwór'));
    for (const [zn, dx, dy, opis] of [['←', -1, 0, 'w lewo'], ['↑', 0, -1, 'w górę'], ['↓', 0, 1, 'w dół'], ['→', 1, 0, 'w prawo']]) {
      const b = document.createElement('button'); b.className = 'act'; b.textContent = zn; b.setAttribute('aria-label', _t('Przesuń o otwór') + ' ' + _t(opis)); b.onclick = () => przesunO(dx, dy); g.append(b);
    }
    w.append(lab, g); pa.append(w);
  }
  if (model.wlasneOtwory(el).length > 1) {   // którym własnym otworem część jest przypięta: przesuwa ją wzdłuż siebie
    const w = document.createElement('div'), lab = document.createElement('span'), g = document.createElement('div'), l = model.wlasneOtwory(el), i = l.indexOf(el.zaczep);
    w.className = 'przes'; lab.className = 'lab'; lab.textContent = _t('Przypięta otworem') + ' ' + (i + 1) + ' / ' + l.length; g.className = 'strz dwa'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', _t('Przypnij innym otworem'));
    for (const [zn, d, opis] of [['‹', -1, 'poprzednim'], ['›', 1, 'następnym']]) {
      const b = document.createElement('button'); b.className = 'act'; b.textContent = zn; b.disabled = !l[i + d]; b.setAttribute('aria-label', _t('Przypnij innym otworem') + ': ' + _t(opis)); b.onclick = () => zmienOtwor(d); g.append(b);
    }
    w.append(lab, g); pa.append(w);
  }
  for (const [t, k, f] of czynnosci(el)) {
    const b = document.createElement('button'), s = document.createElement('span'), kb = document.createElement('kbd');
    b.className = 'act'; if (f === zamienMenu) b.dataset.cz = 'zamien'; s.textContent = k === '' ? t : _t(t); kb.className = 'mono'; kb.textContent = k === '' ? '' : keyText(k); b.append(s, kb); b.onclick = f; pa.append(b);
  }
}
// suwak jako pasek segmentów (jak wskaźnik w urządzeniu); o: { min, max, krok, v, nazwa, opis(x), zmiana(x), start(), koniec() }
function pasek(o) {
  const k = o.krok || 1, n = Math.round((o.max - o.min) / k) + 1, d = document.createElement('div'), r5 = x => Math.round(x * 1e5) / 1e5;
  d.className = 'paski'; d.tabIndex = 0; d.setAttribute('role', 'slider'); d.setAttribute('aria-label', o.nazwa);
  d.setAttribute('aria-valuemin', o.min); d.setAttribute('aria-valuemax', o.max);
  for (let i = 0; i < n; i++) d.append(document.createElement('span'));
  const pokazW = x => { [...d.children].forEach((s, i) => s.classList.toggle('on', i <= Math.round((x - o.min) / k))); d.setAttribute('aria-valuenow', x); d.setAttribute('aria-valuetext', o.opis(x)); };
  pokazW(o.v);
  let teraz = o.v, ciagnie = false;
  const ustaw = x => { x = r5(Math.min(o.max, Math.max(o.min, x))); if (x === teraz) return; if (o.zmiana(x) === false) return; teraz = x; pokazW(x); };
  const zX = e => { const r = d.getBoundingClientRect(); return o.min + Math.min(n - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * n))) * k; };
  d.addEventListener('pointerdown', e => { if (e.button) return; ciagnie = true; if (o.start) o.start(); d.setPointerCapture(e.pointerId); ustaw(zX(e)); });
  d.addEventListener('pointermove', e => { if (ciagnie) ustaw(zX(e)); });
  const koniec = () => { if (!ciagnie) return; ciagnie = false; if (o.koniec) o.koniec(); };
  d.addEventListener('pointerup', koniec); d.addEventListener('pointercancel', koniec);
  d.addEventListener('keydown', e => {
    const s = { ArrowRight: k, ArrowUp: k, ArrowLeft: -k, ArrowDown: -k }[e.key]; if (!s) return;
    e.preventDefault(); e.stopPropagation(); if (o.start) o.start(); ustaw(teraz + s); if (o.koniec) o.koniec();
  });
  return d;
}
// suwak parametru części; przeciągnięcie to jeden krok cofania
function paski(el, p, v, val) {
  let przed = null;
  // parametr z listą dozwolonych wartości (np. długości osi LEGO): suwak chodzi po miejscach na liście
  const W = Array.isArray(p.wartosci) ? p.wartosci : null, z = x => (W ? W[x] : x);
  return pasek({ min: W ? 0 : p.min, max: W ? W.length - 1 : p.max, krok: W ? 1 : p.krok, v: W ? Math.max(0, W.indexOf(v)) : v, nazwa: _t(p.nazwa), opis: x => wartosc(p, z(x)),
    zmiana: x => {
      const stara = model.parametry(el)[p.id], zle0 = klopoty(); model.ustawParametr(el, p.id, z(x));
      if ([...klopoty()].some(id => !zle0.has(id))) { model.ustawParametr(el, p.id, stara); toast(_t('Tak się nie da — coś by w coś weszło')); return false; }   // suwak dalej nie pójdzie
      val.textContent = wartosc(p, z(x)); pokaz(); odswiezReszte2();
    },
    start: () => { przed = stanModelu(); },
    koniec: () => { const p0 = przed; przed = null; if (p0 !== null && stanModelu() !== p0) { dodajCofnij(p0); zapisany = false; odswiez(); sesja(); } } });   // odswiez: mechanika od nowa (pętle, zazębienia)
}
// w trakcie przeciągania odświeżamy tylko ostrzeżenia i licznik, żeby nie przebudować suwaka pod palcem
function odswiezReszte2() {
  const el = zaz != null && model.el(zaz); if (!el) return;
  const o = $('#pOstrz'); o.textContent = '';
  for (const t of ostrzezenia(el)) { const d = document.createElement('div'); d.className = 'ostrz'; d.textContent = _t(t); o.append(d); }
}

/* ---------- klikanie w widoku ---------- */
function zaznacz(id) {
  let e = id != null && model.el(id);
  // kołek wybiera się przez część, którą trzyma
  if (e && e.nalezy != null && e.typ !== 'os') e = model.el(e.nalezy);
  zaz = e ? e.id : null; odswiez();
}
// Podgląd części przed przypięciem: najechanie na miejsce pokazuje, jak część tam stanie (na kopii modelu).
let duchPam = new Map();
if (viewer) viewer.onNajedz = i => {
  if (!reka || i < 0 || pasReki(reka)) { viewer.pokazDuch(null); return; }
  const mj = miejscaReki()[i]; if (!mj) { viewer.pokazDuch(null); return; }
  const klucz = reka + JSON.stringify(rekaPar) + '|' + rekaPrzenies + '|' + mj.el.id + '|' + mj.z.id + '|' + (mj.strona || 0) + '|' + model.zmian + '|' + rekaObrot;   // każda zmiana modelu i obrót unieważniają podgląd
  if (!duchPam.has(klucz)) {
    let wynik = null;
    try {
      const m2 = new Model(kat); m2.zPliku(model.doPliku()); const mj2 = { ...mj, el: m2.el(mj.el.id) }, byly = new Set(m2.elementy.map(e => e.id));
      const prz = rekaPrzenies != null && m2.el(rekaPrzenies);
      if (prz) { m2.przenies(prz, mj2); wynik = [m2, [...m2.galaz(prz.id)]]; }
      else { const e = m2.dodaj(reka, mj2, rekaPar); for (let i = 0; i < rekaObrot && (m2.naKolkach(e) || m2.naKrzyzu(e)); i++) m2.obroc(e); wynik = [m2, m2.elementy.filter(x => !byly.has(x.id)).map(x => x.id)]; }
    } catch (e) { wynik = null; }
    if (duchPam.size > 40) duchPam.clear(); duchPam.set(klucz, wynik);
  }
  const w = duchPam.get(klucz); viewer.pokazDuch(w && w[0], w && w[1]);
};
if (viewer) viewer.onPick = t => {
  closeMenu();
  if (spinam) { if (t && t.miejsce !== undefined) spnijKlik(t.miejsce); else { spinam = null; pokaz(); } return; }
  if (reka && t && t.miejsce !== undefined && pasReki(reka)) {   // łańcuch, gumka, lina
    const m = miejscaReki()[t.miejsce], rodzaj = pasReki(reka); if (!m) return;
    if (rodzaj !== 'lina' && pasStart == null) { pasStart = m.el.id; zaz = m.el.id; pokaz(); $('#rekaRada').textContent = _t('teraz kliknij drugą'); return; }
    const a = rodzaj === 'lina' ? m.el : model.el(pasStart), b = rodzaj === 'lina' ? null : m.el; reka = null; ustawReke(null);
    zmien(() => { model.dodajPas(rodzaj, a, b); zaz = null; });
    return;
  }
  if (reka && t && t.miejsce !== undefined) {
    const m = miejscaReki()[t.miejsce]; if (!m) return;
    const typ = reka, par = rekaPar, prz = rekaPrzenies != null && model.el(rekaPrzenies); reka = null; ustawReke(null);
    const obr = rekaObrot;
    zmien(() => { if (prz) model.przenies(prz, m); else { const e = model.dodaj(typ, m, par); for (let i = 0; i < obr && (model.naKolkach(e) || model.naKrzyzu(e)); i++) model.obroc(e); zaz = e.id; } });
    return;
  }
  if (reka) { ustawReke(null); return; }
  zaznacz(t && t.el !== undefined ? t.el : null);
};
function usun() {
  if (zaz == null) return;
  zmien(() => { model.usun(zaz); zaz = null; });
}
// czynności zaznaczonej części: [napis, skrót, funkcja, czy dostępna]
function czynnosci(el) {
  const przypiety = el.rodzic != null;
  return [
    // koła i zębatki na osi wyglądają tak samo po obrocie, a koło z pary ma już swoje lustro — tych czynności nie pokazujemy
    // Po zamocowaniu tylko drobne korekty, jak przy prawdziwych klockach (zgłoszenie 3.12.2026: „zrozumiałe dla dziecka”):
    // wymiary i „przesuń o otwór” są wyżej w panelu, tu Obróć i Usuń. Reszta (lustro, powiel, przenieś, luz, spinanie)
    // zostaje tylko pod klawiszami dla dorosłych.
    ...model.pasy.filter(p => p.a === el.id || p.b === el.id).map(p => [_t({ lancuch: 'Zdejmij łańcuch', gumka: 'Zdejmij gumkę', lina: 'Zdejmij linę' }[p.rodzaj]), '', () => zmien(() => model.usunPas(p.id)), true, true]),
    ['Obróć', 'R', obroc, model.naKolkach(el) || (model.naKrzyzu(el) && !model.parami(el.typ) && model.czesc(el).zebatka === undefined)],
    ['Usuń', 'Backspace', usun, true],
  ].filter(c => c[3]);
}
function obroc() { const el = zaz != null && model.el(zaz); if (el && (model.naKolkach(el) || model.naKrzyzu(el))) zmien(() => model.obroc(el)); }
function lustro() {
  const el = zaz != null && model.el(zaz); if (!el || el.rodzic == null) return;
  let w; zmien(() => { w = model.lustro(el); });
  if (w === null) toast(_t('Ta część stoi na środku — nie ma drugiej strony'));
  else if (w === false) toast(_t('Po drugiej stronie nie ma wolnego miejsca'));
}
// „Obraca się” / „Na sztywno”: część na jednym kołku bez tarcia albo na dwóch z tarciem
function luz() { const el = zaz != null && model.el(zaz); if (el && model.maLuz(el)) zmien(() => model.ustawLuz(el, !model.luzny(el))); }
// Zepnij: otwór zaznaczonej części z otworem innej (kołek bez tarcia). Tak powstają pętle z dźwigni.
const rownolegle = (a, b) => Math.abs(a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2]) > 0.99;
function zepnij() {
  const el = zaz != null && model.el(zaz); if (!el || el.rodzic == null || model.czesc(el).lacznik) return;
  const moje = model.otworyDoSpiecia(el); if (!moje.length) { toast(_t('Ta część nie ma wolnego otworu')); return; }
  ustawReke(null); spinam = { el, moje, a: null, cele: [] };
  if (moje.length === 1) return spnijKlik(0);
  toast(_t('Kliknij otwór tej części, który chcesz spiąć')); pokaz();
}
function spnijKlik(i) {
  if (!spinam) return;
  if (!spinam.a) {
    const a = spinam.moje[i]; if (!a) return;
    // otwory innych części o tym samym kierunku; nie te na sztywno połączone z tą częścią
    const moj = mech.wirnik(spinam.el.id), cele = model.celeSpiecia(spinam.el).filter(b => rownolegle(a, b) && mech.wirnik(b.el.id) !== moj);
    if (!cele.length) { spinam = null; toast(_t('Nie ma otworu, z którym da się to spiąć')); pokaz(); return; }
    spinam.a = a; spinam.cele = cele; toast(_t('Kliknij otwór, z którym chcesz spiąć')); pokaz(); return;
  }
  const a = spinam.a, b = spinam.cele[i]; spinam = null; if (!b) { pokaz(); return; }
  let udane = true; const przed = stanModelu();
  zmien(() => { const s = model.spnij(a, b); if (!s) { udane = false; return; } mech.przelicz(); if (mech.konflikty.some(k => k.rodzaj === 'spiecie' && k.ids.includes(s.a) && k.ids.includes(s.b))) { model.zPliku(JSON.parse(przed)); udane = false; } });
  if (!udane) toast(_t('Te otwory się nie spotkają — części są za krótkie albo nic się tu nie obraca'));
}
function powiel() { const el = zaz != null && model.el(zaz); if (!el || el.rodzic == null) return; if (!model.miejsca(el.typ, null, model.parametry(el)).length) { toast(_t(brakMiejsca(el.typ))); return; } ustawReke(el.typ, model.parametry(el)); }
// Przesuń o otwór: zaznaczona część przeskakuje do najbliższego wolnego miejsca w stronę strzałki (tak, jak widać na
// ekranie). Najpierw miejsca na tej samej części i po tej samej stronie, dopiero potem dalsze.
function przesunO(dx, dy) {
  const el = zaz != null && model.el(zaz); if (!el || el.rodzic == null || !viewer || tryb !== 'buduj') return false;
  const zestaw = model.zestawKol(el), baza = zestaw ? model.el(el.rodzic) : el, r = model.el(baza.rodzic), z0 = r && model.zaczep(r, baza.zaczepRodzica); if (!z0) return false;
  const tu = model.wSwiecie(r, z0, baza.strona), a = viewer.naEkran(tu.p);
  let naj = null;
  for (const m of model.miejscaDla(el)) {
    if (zestaw && m.el.typ === 'os') continue;
    const w = model.wSwiecie(m.el, m.z, m.strona), b = viewer.naEkran(w.p), vx = b[0] - a[0], vy = b[1] - a[1], d = Math.hypot(vx, vy); if (d < 2) continue;
    const cos = (vx * dx + vy * dy) / d; if (cos < 0.6) continue;
    const obok = m.el === r && (m.strona || 0) === (baza.strona || 0) && w.n[0] * tu.n[0] + w.n[1] * tu.n[1] + w.n[2] * tu.n[2] > 0.99;
    const ocena = d / cos * (obok ? 1 : 4);
    if (!naj || ocena < naj.ocena) naj = { m, ocena };
  }
  if (!naj) { toast(_t('W tę stronę nie ma wolnego miejsca')); return false; }
  zmien(() => model.przenies(el, naj.m)); return true;
}
// Zamień na…: lista części tego samego rodzaju; wybrana staje w miejscu zaznaczonej
function zamienMenu() {
  const el = zaz != null && model.el(zaz); if (!el) return;
  const lista = model.zamienniki(el); if (!lista.length) return;
  const b = [...$('#pActs').querySelectorAll('.act')].find(x => x.dataset.cz === 'zamien') || $('#panel');
  toggleMenu(b, lista.map(t => ({ t: _t(kat.czesci[t].nazwa), f: () => zamien(t) })));
}
function zamien(typ) { const el = zaz != null && model.el(zaz); if (el) zmien(() => model.zamien(el, typ)); }
function zmienOtwor(d) { const el = zaz != null && model.el(zaz); if (el) zmien(() => model.zmienOtwor(el, d)); }
function przenies() {
  const el = zaz != null && model.el(zaz); if (!el || el.rodzic == null) return;
  if (!model.miejscaDla(el).length) { toast(_t(brakMiejsca(el.typ))); return; }
  ustawReke(el.typ, null, el.id);
}

/* ---------- pliki ---------- */
let kolejka = Promise.resolve();
const kolej = f => (kolejka = kolejka.then(f, f));
async function pytaj() {
  if (zapisany || !model.elementy.length) return true;
  const r = await api.askSave(plik ? plik.name : nazwaModelu());
  if (r === 'cancel') return false;
  if (r === 'save') return zapisz(false);
  return true;
}
function wczytaj(text, p) {
  let d; try { d = JSON.parse(text); } catch (e) { toast(_t('To nie jest model Klocków')); return false; }
  // przepisy części od Claude'a, które model niesie ze sobą: sprawdzane jak każdy obcy przepis i dokładane na półkę
  let nowe = 0;
  for (const c of d && Array.isArray(d.czesci) ? d.czesci.slice(0, 50) : []) {
    const s = sprawdzPrzepis(kat, c); if (!s.czesc || Object.hasOwn(kat.czesci, s.czesc.id)) continue;
    kat.czesci[s.czesc.id] = s.czesc; nowe++; api.partSave(s.czesc);
  }
  if (nowe) polka();
  const m2 = new Model(kat); let w;
  try { w = m2.zPliku(d); m2.uklad(); m2.uwagi(); new Mechanika(m2).przelicz(); }   // próba na kopii: uszkodzony plik nie rusza otwartego modelu
  catch (e) { toast(_t(/nowszej/.test(e.message) ? 'Ten model jest z nowszej wersji programu' : 'To nie jest model Klocków')); return false; }
  model.zPliku(d);
  // stary plik z dwoma napędami (silnik + korba w schowku), bez baterii: przełącznika „Silnik” już nie ma, więc
  // maszyna otwiera się na korbę, a schowek znika (zgłoszenie recenzenta 3.12.2026)
  if (model.naped && !model.zasilany()) { if (model.mozePrzelaczycNaped() && model.napedTeraz() === 'silnik') model.przelaczNaped(); model.naped = null; model.zmiana(); }
  zaz = null; reka = null; ustawReke(null); cofnij = []; ponow = []; galeriaOtwarta = false; odZera = false;
  plik = p; zapisany = true; nazwaWlasna = null;
  if (viewer) viewer.moved = false;
  // model wczytany bez części, których ten komputer nie zna, nie zostaje podpięty do pliku — zapis nie zgubi ich po cichu
  if (w.pominiete) { toast(_t('Pominięto nieznane części') + ': ' + w.pominiete + '. ' + _t('Plik zostaje nietknięty — zapisz model pod nową nazwą.')); if (p) { nazwaWlasna = p.name.replace(/\.klocki$/i, ''); plik = null; zapisany = false; } }
  odswiez(); sesja(); if (plik) api.fileCurrent(plik.path);
  return true;
}
const otworz = () => kolej(async () => {
  if (!(await pytaj())) return;
  const r = await api.fileOpen(); if (!r) return;
  if (r.error) { toast(_t('Nie udało się otworzyć pliku')); return; }
  wczytaj(r.text, { path: r.path, name: r.name, odcisk: r.odcisk });
});
const otworzSciezke = f => kolej(async () => {
  if (!(await pytaj())) return;
  const r = await api.fileRead(f);
  if (r.error) { toast(_t(r.missing ? 'Nie ma już tego pliku' : 'Nie udało się otworzyć pliku')); return; }
  wczytaj(r.text, { path: r.path, name: r.name, odcisk: r.odcisk });
});
async function zapisz(jako) {
  const text = JSON.stringify(model.doPliku(), null, 1);
  const r = !jako && plik ? await api.fileSave(plik.path, text, plik.odcisk) : await api.fileSaveAs(nazwaModelu(), text);
  if (!r) return false;
  if (r.error) { toast(_t('Nie udało się zapisać pliku')); return false; }
  plik = { path: r.path, name: r.name, odcisk: r.odcisk }; zapisany = true; tytul(); sesja(); api.fileCurrent(r.path);
  toast(_t('Zapisano') + ': ' + r.name); return true;
}
// gotowy model z katalogu: otwiera się jako nowy, niezapisany model pod swoją nazwą
// Galeria na pustym ekranie: gotowe maszyny w trzech grupach i losowanie. Stąd się zaczyna — bierze się maszynę
// i ją przerabia; budowanie od zera to wzięcie części z półki.
// Wybór maszyny można też otworzyć nad bieżącym modelem (guzik z kafelkami); drugie kliknięcie albo Esc go zamyka,
// a model zostaje. Dopiero wybranie maszyny pyta o zapis i podmienia model.
let galeriaOtwarta = false, odZera = false;
function galeriaPokaz(v) {
  if (v && tryb !== 'buduj') ustawTryb('buduj');
  if (v && !model.elementy.length) { odZera = false; odswiez(); return; }   // puste pole: „Maszyny” wraca do galerii
  galeriaOtwarta = !!v && model.elementy.length > 0; if (galeriaOtwarta) { otworzSzuflade(null); reka = null; ustawReke(null); zaz = null; if (sam) krecSam(false); }
  odswiez();
}
const GRUPY = [['jezdzi', 'Jeżdżą'], ['chodzi', 'Chodzą'], ['pracuje', 'Pracują w miejscu']];
// Dwie bazy maszyn (Michał, 3.12.2026): „Na korbę” (bez baterii: korba, pokrętło, popchnięcie) i „Na baterię” (silnik
// i pojemnik na baterie na pokładzie). Zakładka w galerii wybiera bazę; kostki losują z niej.
const BAZY = [['korba', 'Na korbę'], ['bateria', 'Na baterię']];
let baza = store.get('baza', 'korba') === 'bateria' ? 'bateria' : 'korba';
const zBazy = x => (x.zasilanie || 'korba') === baza;
function ustawBaze(b) { baza = b; store.set('baza', b); const g = $('#galeria'); if (g) g.dataset.stan = ''; galeria(); }
let galeriaNr = 0;
function galeria() {
  const g = $('#galeria'); if (!g) return;
  const stan = root.dataset.theme + '|' + _lang + '|' + kat.modele.length + '|' + baza; if (g.dataset.stan === stan && g.childElementCount) return;   // już narysowana
  g.dataset.stan = stan; g.textContent = ''; const nr = ++galeriaNr, obrazki = [];
  // Na górze: tytuł i dwa duże guziki (losowa maszyna, budowanie od zera); niżej trzy grupy maszyn. Kostka przy nazwie
  // grupy losuje maszynę z tej grupy (zgłoszenie 3.12.2026: ekran startowy był niezrozumiały).
  const KOSTKA = [['rect', { x: 4, y: 4, width: 20, height: 20, rx: 4.5 }], ...[[9.5, 9.5], [18.5, 9.5], [14, 14], [9.5, 18.5], [18.5, 18.5]].map(([cx, cy]) => ['circle', { cx, cy, r: 1.2 }])];
  const gora = document.createElement('div'); gora.className = 'ggora';
  const h = document.createElement('h2'); h.textContent = _t('Co budujemy?');
  const duzy = (napis, ik, f, klasa) => { const b = document.createElement('button'), s = document.createElement('span'), k = ikona(ik); b.className = 'gduzy ' + klasa; s.textContent = napis; b.append(k, s); b.onclick = f; return b; };
  gora.append(h, duzy(_t('Losuj maszynę'), KOSTKA, () => losujModel(), 'los'), duzy(_t('Zacznij od zera'), [['path', { d: 'M14 7v14M7 14h14' }]], () => nowy(true), 'zero'),
    duzy(_t('Skonstruuj pojazd'), [['path', { d: 'M3 17h22v-3l-3-1h-4l-2-4H9l-1 4H5l-2 1z' }], ['circle', { cx: 8.5, cy: 20, r: 3 }], ['circle', { cx: 20, cy: 20, r: 3 }], ['path', { d: 'M23 3l.7 2 2 .7-2 .7L23 8.4l-.7-2-2-.7 2-.7z' }]], () => otworzClaude('model'), 'claude'));
  // zakładki baz pod tytułem
  const bz = document.createElement('div'); bz.className = 'seg gbazy'; bz.setAttribute('role', 'group');
  for (const [id, n] of BAZY) { const b = document.createElement('button'); b.textContent = _t(n); b.dataset.baza = id; b.classList.toggle('on', id === baza); b.setAttribute('aria-pressed', String(id === baza)); b.onclick = () => { if (id !== baza) ustawBaze(id); }; bz.append(b); }
  g.append(gora, bz); segInit(bz);
  const przycisk = (napis, f, klasa, id) => {
    const b = document.createElement('button'), s = document.createElement('span'); b.className = 'gm' + (klasa ? ' ' + klasa : ''); s.textContent = napis; b.onclick = f;
    if (id) { const m = kat.modele.find(x => x.id === id), ik = ikona(m && Array.isArray(m.ikona) && m.ikona.length ? m.ikona : [['rect', { x: 6, y: 9, width: 16, height: 10, rx: 2 }]]); ik.classList.add('gik'); b.append(ik); } else if (klasa === 'zero') { const k = ikona([['path', { d: 'M14 7v14M7 14h14' }]]); k.classList.add('gik'); b.append(k); } else if (klasa === 'los') { const k = ikona([['rect', { x: 4, y: 4, width: 20, height: 20, rx: 4.5 }], ...[[9.5, 9.5], [18.5, 9.5], [14, 14], [9.5, 18.5], [18.5, 18.5]].map(([cx, cy]) => ['circle', { cx, cy, r: 1.2 }])]); k.classList.add('gkostka'); b.append(k); }
    b.append(s); return b;
  };
  for (const [id, nazwa] of GRUPY) {
    const lista = kat.modele.filter(m => (m.rodzaj || 'pracuje') === id && zBazy(m)); if (!lista.length) continue;
    const gr = document.createElement('div'), n = document.createElement('div'), k = document.createElement('div'); gr.className = 'ggr'; n.className = 'gnag'; k.className = 'gk';
    const nn = document.createElement('span'); nn.textContent = _t(nazwa); const kb = document.createElement('button'); kb.className = 'gkost'; kb.append(ikona(KOSTKA)); kb.dataset.tip = _t('Losuj') + ': ' + _t(nazwa); kb.setAttribute('aria-label', _t('Losuj') + ': ' + _t(nazwa)); kb.onclick = () => losujModel(undefined, id); n.append(nn, kb);
    for (const m of lista) k.append(przycisk(_t(m.nazwa), () => otworzGotowy(m.id), '', m.id));
    gr.append(n, k); g.append(gr);
  }
  dopasujGalerie();
}
// Galeria ma się mieścić bez przewijania: gdy maszyn jest dużo albo okno małe, kafle robią się kolejno ciaśniejsze.
function dopasujGalerie() {
  const g = $('#galeria'); if (!g || $('#pusto').hidden) return;
  for (const k of ['c1', 'c2', 'c3', 'c4']) g.classList.remove(k);
  // c4: gdy nawet najciaśniej się nie mieści — przewijanie, żeby nic nie zniknęło
  for (const k of ['c1', 'c2', 'c3', 'c4']) { if (g.scrollHeight <= g.clientHeight + 1) break; g.classList.add(k); }
}
addEventListener('resize', () => dopasujGalerie());
const otworzGotowy = id => kolej(async () => {
  const g = kat.modele.find(x => x.id === id); if (!g || !(await pytaj())) return false;
  let t; try { const r = await fetch('katalog/modele/' + encodeURIComponent(g.id) + '.klocki'); if (!r.ok) throw new Error(r.status); t = await r.text(); } catch (e) { toast(_t('Nie udało się otworzyć pliku')); return false; }
  if (!wczytaj(t, null)) return false;
  nazwaWlasna = g.nazwa; tytul(); return true;
});
const zapiszPlik = jako => kolej(() => zapisz(jako));
// odZera: puste pole z półką zamiast galerii („Zacznij od zera”; zgłoszenie 3.12.2026 — pusty model wracał do galerii)
const nowy = (zera = false) => kolej(async () => {
  if (!(await pytaj())) return;
  galeriaOtwarta = false; odZera = !!zera; model.zPliku({ format: FORMAT, wersja: WERSJA, elementy: [] }); plik = null; nazwaWlasna = null; zapisany = true; zaz = null; cofnij = []; ponow = []; ustawReke(null);
  if (viewer) { viewer.moved = false; viewer.fitted = false; }
  odswiez(); sesja();
});
// Górny pasek: trzy guziki z ikonami (nowy model, otwórz, zapisz) i ustawienia. Gotowe maszyny są tylko w galerii,
// do której wraca „Nowy model”. „Otwórz” pokazuje ostatnie pliki, gdy jakieś są.
async function plikMenu(e) {
  const ost = await api.recents(), inne = ost.filter(x => !plik || x.path !== plik.path).slice(0, 6);
  if (!inne.length) return otworz();
  const rows = [{ t: _t('Otwórz…'), k: 'mod+O', f: otworz }, '-', { info: _t('Ostatnie') }];
  for (const x of inne) rows.push({ t: x.name.replace(/\.klocki$/i, ''), f: () => otworzSciezke(x.path) });
  toggleMenu($('#otworzBtn'), rows, e.detail === 0);
}
$('#otworzBtn').onclick = plikMenu;
$('#nowyBtn').onclick = () => galeriaPokaz(!galeriaOtwarta);
$('#zapiszBtn').onclick = () => { zagraj($('#zapiszBtn'), 'tak'); zapiszPlik(false); };
// plik upuszczony na okno
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => {
  e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f) return;
  const p = await api.fileDropped(f); if (p) otworzSciezke(p); else toast(_t('Klocki otwierają tylko pliki .klocki'));
});
const POLECENIA = { new: nowy, open: otworz, save: () => zapiszPlik(false), 'save-as': () => zapiszPlik(true), undo: () => historia(true), redo: () => historia(false),
  'export-3mf': async () => { ustawTryb('druk'); await druk.gotowe(); kolej(() => druk.zapisz3mf($('#glowny'))); } };
const modal = () => !$('#keysModal').hidden || !$('#dopModal').hidden || !$('#claudeModal').hidden;
api.onMenuCmd(c => { if (POLECENIA[c] && !modal()) { closeMenu(); POLECENIA[c](); } });
api.onOpenPath(f => otworzSciezke(f));

/* ---------- dopasowanie otworów i próbka Technic ---------- */
// Wymiary otworów zależą od drukarki i filamentu: wybiera się je po wydrukowaniu próbki (numer otworu od ściętego rogu).
let dop = { otwor: DOPASOWANIE.otwor, krzyz: 2 };
try { const d = JSON.parse(store.get('dopasowanie', 'null')); if (d && PROBKA.otwory.includes(d.otwor) && PROBKA.krzyze[d.krzyz]) dop = { otwor: d.otwor, krzyz: d.krzyz }; } catch (e) {}
function zastosujDopasowanie(zapisz) {
  const [krzyzDl, krzyzGr] = PROBKA.krzyze[dop.krzyz];
  bryly.ustawDopasowanie({ otwor: dop.otwor, kolnierz: dop.otwor + 1.4, krzyzDl, krzyzGr });
  if (zapisz) { store.set('dopasowanie', JSON.stringify(dop)); odswiez(); }
}
zastosujDopasowanie(false);
const mm = x => String(x.toFixed(2)).replace('.', _lang === 'en' ? '.' : ',') + ' mm';
function dopFill() {
  const l = $('#dopList'); l.textContent = '';
  const wiersz = (nazwa, opis, o) => {
    const w = document.createElement('div'), r1 = document.createElement('div'), lab = document.createElement('span'), val = document.createElement('span');
    w.className = 'prm'; r1.className = 'r1'; lab.className = 'lab'; val.className = 'val'; lab.textContent = nazwa; val.textContent = opis(o.v); r1.append(lab, val);
    w.append(r1, pasek({ ...o, nazwa, opis, zmiana: x => { val.textContent = opis(x); o.zmiana(x); } })); l.append(w);
  };
  const nrO = x => PROBKA.otwory.indexOf(x) + 1;
  wiersz(_t('Otwór na kołek i oś'), x => _t('nr') + ' ' + nrO(x) + ' · ' + mm(x), { min: PROBKA.otwory[0], max: PROBKA.otwory[PROBKA.otwory.length - 1], krok: 0.05, v: dop.otwor, zmiana: x => { dop.otwor = x; }, koniec: () => zastosujDopasowanie(true) });
  wiersz(_t('Otwór krzyżowy'), x => _t('nr') + ' ' + (x + 1) + ' · ' + mm(PROBKA.krzyze[x][0]) + ' × ' + mm(PROBKA.krzyze[x][1]), { min: 0, max: PROBKA.krzyze.length - 1, krok: 1, v: dop.krzyz, zmiana: x => { dop.krzyz = x; }, koniec: () => zastosujDopasowanie(true) });
}
let dopBack = null;
function toggleDop(v) {
  const m = $('#dopModal'); if (v === !m.hidden) return;
  if (v) { closeMenu(); dopBack = document.activeElement; dopFill(); m.hidden = false; $('#dopClose').focus({ focusVisible: false }); }
  else { m.hidden = true; if (dopBack && dopBack !== document.body) dopBack.focus({ focusVisible: false }); else document.activeElement.blur(); dopBack = null; }
}
$('#dopClose').onclick = () => toggleDop(false);
$('#dopModal .scrim').onclick = () => toggleDop(false);
// próbka: jedna listewka w pliku 3MF, gotowa do otwarcia w Bambu Studio
const zapiszProbke = () => kolej(async () => {
  const r = await bryly.czekaj('probka', () => ({ probka: true }));
  if (!r) { zagraj($('#probkaBtn'), 'nie'); toast(_t('Nie udało się przygotować próbki')); return false; }
  const d = doDruku(r.calosc, [0, 0, 1]), w = await api.export3mf(_t('Próbka Technic'), mf3([{ nazwa: _t('Próbka Technic'), druk: d, sztuki: [{ plyta: 0, x: 0, y: 0, obrot: 0 }] }], 0));
  if (!w) return false;
  if (w.error) { toast(_t('Nie udało się zapisać pliku')); return false; }
  toast(_t('Zapisano') + ': ' + w.name); return true;
});
$('#probkaBtn').onclick = zapiszProbke;

/* ---------- Claude: nowe części i modele z opisu ---------- */
// Claude oddaje dane (przepis albo plan), program je sprawdza; o przyjęciu części na półkę decyduje człowiek.
const CLAUDE_BLEDY = { klucz: 'Klucz API jest nieprawidłowy albo nie ma uprawnień. Usuń go i wpisz nowy.', limit: 'Za dużo zapytań albo wyczerpany limit konta. Spróbuj później.', siec: 'Brak połączenia z internetem.',
  odmowa: 'Claude odmówił odpowiedzi na ten opis. Opisz część inaczej.', dlugie: 'Odpowiedź wyszła za długa. Opisz prostszą część.', zapytanie: 'Zapytanie zostało odrzucone.', api: 'Usługa Claude chwilowo nie odpowiada. Spróbuj później.' };
let claudeCo = 'czesc', claudeTrwa = false, claudeMa = null, claudeBack = null, claudeNr = 0;
// Czekanie na Claude'a: kroki (Claude projektuje → bryła i druk → przypinanie → zęby), która to próba, ile już trwa.
const czk = { proba: 1, etap: 'claude', zeby: false, start: 0, zegar: 0, braki: [] };   // braki: części dorabiane do pojazdu
function czekanie(v) {
  const box = $('#claudeCzeka');
  if (v === true) { Object.assign(czk, { proba: 1, etap: claudeCo === 'czesc' ? 'claude' : 'braki', zeby: false, start: performance.now(), braki: [] }); clearInterval(czk.zegar); czk.zegar = setInterval(() => czekanie(), 1000); box.hidden = false; }
  if (v === false) { clearInterval(czk.zegar); box.hidden = true; return; }
  // pojazd: sprawdzenie półki → każda dorabiana część → układanie pojazdu (poprawki liczą się przy bieżącym kroku)
  const kroki = claudeCo === 'czesc' ? [['claude', 'Claude projektuje część'], ['bryla', 'Sprawdzam bryłę i druk'], ['montaz', 'Przypinam do belki, ramy i osi'], ...(czk.zeby ? [['zeby', 'Sprawdzam, czy zęby pasują do LEGO']] : [])]
    : [['braki', 'Claude sprawdza, czego brakuje na półce'], ...czk.braki.map((b, i) => ['czesc' + i, _t('Claude dorabia część') + ': ' + b.nazwa]), ['model', 'Claude układa pojazd']];
  const ol = $('#claudeKroki'); ol.textContent = ''; const i0 = kroki.findIndex(k => k[0] === czk.etap), prob = claudeCo === 'czesc' ? 0 : i0;
  kroki.forEach(([id, t], i) => { const li = document.createElement('li'), s = document.createElement('span'); s.textContent = _t(t); li.append(s); li.className = i < i0 ? 'zrobione' : i === i0 ? 'teraz' : '';
    if (i === prob && czk.proba > 1) { const p = document.createElement('span'); p.className = 'popr'; p.textContent = _t('poprawka') + ' ' + (czk.proba - 1) + ' / ' + (PROBY - 1); li.append(p); }
    ol.append(li); });
  const s = Math.round((performance.now() - czk.start) / 1000); $('#claudeCzas').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' · ' + _t(claudeCo === 'czesc' || !czk.braki.length ? 'zwykle od pół minuty do półtorej' : 'z nowymi częściami zwykle kilka minut');
}
const wlasne = () => Object.values(kat.czesci).filter(c => c.pochodzenie === 'claude');
async function claudeRysuj() {
  let st; try { st = await api.claudeStatus(); } catch (e) { st = { dostepny: false }; }
  if (window.klockiTest && window.klockiTest.claudeUdawaj) st = { dostepny: true, klucz: true };   // sprawdzian: udawany Claude, bez klucza
  $('#claudeBrak').hidden = !!st.dostepny; $('#claudeKlucz').hidden = !st.dostepny || !!st.klucz; $('#claudeForm').hidden = !st.dostepny || !st.klucz;
  if (st.dostepny && !st.klucz) $('#kluczIn').setAttribute('placeholder', 'sk-ant-…');
  for (const b of $('#claudeCo').querySelectorAll('button')) { b.classList.toggle('on', b.dataset.c === claudeCo); b.setAttribute('aria-pressed', String(b.dataset.c === claudeCo)); }
  $('#claudeOpis').setAttribute('placeholder', _t(claudeCo === 'czesc' ? 'Opisz część, np. „łyżka koparki z zębami” albo „skrzydło jak u nietoperza”' : 'Opisz model, np. „łódź-pająk z sześcioma nogami” albo „wóz strażacki z drabiną”'));
  $('#claudeWyslij').disabled = claudeTrwa; $('#claudeOpis').disabled = claudeTrwa;
  $('#claudeWynik').hidden = !claudeMa;
  { const ik = $('#claudeIkona'); ik.textContent = ''; if (claudeMa && claudeMa.rodzaj === 'czesc' && Array.isArray(claudeMa.czesc.ikona)) ik.append(ikona(claudeMa.czesc.ikona)); }
  pokazMiniature(claudeMa);
  if (claudeMa) { $('#claudeNazwa').textContent = _t(claudeMa.nazwa); $('#claudeBierz').querySelector('span').textContent = _t(claudeMa.rodzaj === 'czesc' ? 'Dodaj na półkę' : 'Otwórz model'); }
  const l = $('#claudeWlasne'); l.textContent = '';
  if (wlasne().length) { const h = document.createElement('div'); h.className = 'gh'; h.textContent = _t('Części od Claude\'a na półce'); l.append(h); }
  for (const c of wlasne()) {
    const w = document.createElement('div'), n = document.createElement('span'), b = document.createElement('button'), s = document.createElement('span');
    w.className = 'lk'; n.className = 'n'; n.textContent = _t(c.nazwa); w.append(obrazekCzesci(c)); b.className = 'tb maly'; s.textContent = _t('usuń'); b.append(s); b.style.margin = '0';
    b.onclick = () => usunWlasna(c.id, b); w.append(n, b); l.append(w);
  }
}
function claudeKomunikat(lista, stan) {
  $('#claudeStan').textContent = stan || ''; const o = $('#claudeBledy'); o.textContent = '';
  for (const t of lista || []) { const d = document.createElement('div'); d.className = 'ostrz'; d.textContent = t; o.append(d); }
}
async function claudeWyslij() {
  const opis = $('#claudeOpis').value.trim();
  if (claudeTrwa) return;
  if (opis.length < 3) { zagraj($('#claudeWyslij'), 'nie'); claudeKomunikat([], _t('Najpierw opisz, czego potrzebujesz')); return; }
  claudeTrwa = true; claudeMa = null; claudeKomunikat([], ''); claudeRysuj();
  const co = claudeCo;   // rodzaj zamówienia z chwili wysłania
  const moje = ++claudeNr; czekanie(true);
  const zapytaj0 = window.klockiTest && window.klockiTest.claudeUdawaj ? window.klockiTest.claudeUdawaj : (system, messages) => api.claudeAsk(system, messages);
  // po „Przerwij” porzucone zamówienie nie zadaje już płatnych pytań ani nie liczy brył (zgłoszenie recenzenta 3.12.2026)
  const przerwane = () => moje !== claudeNr, zapytaj = (system, messages) => przerwane() ? Promise.resolve({ error: 'przerwane' }) : zapytaj0(system, messages);
  const postep = nr => { if (moje === claudeNr) { czk.proba = nr; if (co === 'czesc') czk.etap = 'claude'; czekanie(); } };
  // etapy pojazdu: lista dorabianych części, która jest teraz w robocie, potem układanie
  const etapPojazdu = (e, d) => { if (moje !== claudeNr) return; if (e === 'lista') czk.braki = d; else { czk.etap = e === 'czesc' ? 'czesc' + d.nr : e; czk.proba = 1; } czekanie(); };
  const policzBryle = async d => { if (przerwane()) return { blad: 'przerwane' }; const w = await bryly.czekaj('C:' + JSON.stringify(d), () => d); return w || { blad: 'bryła nie jest szczelna' }; };
  const przetnij = async (a, b) => { if (przerwane()) return Infinity; const w = await bryly.czekaj('P:' + Math.random(), () => ({ przeciecie: { a, b } })); return w ? w.objetosc : Infinity; };
  const etap = (e, c) => { if (moje === claudeNr) { czk.etap = e; if (c && c.zebatka !== undefined) czk.zeby = true; czekanie(); } };
  let r;
  try {
    r = co === 'czesc'
      ? await nowaCzesc(kat, opis, { zapytaj, postep, etap, zajete: Object.keys(kat.czesci), policzBryle, przetnij })
      : await zbudujPojazd(kat, opis, { zapytaj, postep, etap: etapPojazdu, policzBryle, przetnij });
  } catch (e) { r = { blad: 'api' }; errors.push('claude: ' + e.message); }
  if (moje !== claudeNr) return;   // przerwane: odpowiedź, która przyszła później, nic nie zmienia
  claudeTrwa = false; czekanie(false);
  if (r.blad) claudeKomunikat([_t(CLAUDE_BLEDY[r.blad] || CLAUDE_BLEDY.api)]);
  else if (r.bledy.length) claudeKomunikat([_t('Po trzech próbach wciąż coś się nie zgadza. Spróbuj opisać to prościej albo inaczej.'), ...r.bledy.slice(0, 3)]);
  else {
    claudeMa = co === 'czesc' ? { rodzaj: 'czesc', nazwa: r.wynik.nazwa, czesc: r.wynik } : { rodzaj: 'model', nazwa: r.wynik.nazwa || 'Model od Claude\'a', model: r.wynik.model, nowe: r.nowe || [] };
    const nowe = co === 'czesc' ? [] : (r.nowe || []).map(c => c.nazwa), nieudane = co === 'czesc' ? [] : r.nieudane || [], nieuzyte = co === 'czesc' ? [] : r.nieuzyte || [];
    claudeKomunikat([...(nieudane.length ? [_t('Tych części nie udało się zrobić, pojazd jest bez nich') + ': ' + nieudane.join(', ')] : []), ...(nieuzyte.length ? [_t('Claude zrobił te części, ale ich nie użył') + ': ' + nieuzyte.join(', ')] : [])], _t('Gotowe') + (r.proby > 1 ? ' · ' + _ile(r.proby - 1, 'poprawka', 'poprawki', 'poprawek') : '') + (r.pominiete ? ' · ' + _t('bez') + ' ' + _ile(r.pominiete, 'części, która nie pasowała', 'części, które nie pasowały', 'części, które nie pasowały') : '') + (nowe.length ? ' · ' + _t('nowe części') + ': ' + nowe.join(', ') : ''));
  }
  claudeRysuj();
}
// Obrazek części od Claude'a do list (szuflada „Moje części”, lista w okienku): najpierw jej ikona, a gdy wątek
// policzy bryłę — miniatura 3D. Pamiętane według części i motywu.
const obrazki = new Map();
function obrazekCzesci(c) {
  const kl = c.id + '|' + root.dataset.theme, box = document.createElement('span'); box.className = 'obr';
  if (obrazki.has(kl)) { const im = new Image(); im.src = obrazki.get(kl); im.alt = ''; box.append(im); return box; }
  box.append(ikona(c.ikona));
  const par = domyslne(c), kk = { ...kat, czesci: { ...kat.czesci, [c.id]: c } };
  bryly.czekaj('M:' + c.id + JSON.stringify(par), () => ({ prymitywy: brylaCzesci(kk, c, par), zaczepy: zaczepyCzesci(kk, c, par), gora: goraDruku(c) })).then(w => {
    if (!w || !w.calosc) return; let url; try { url = miniaturaObraz(w.calosc, root.dataset.theme === 'light' ? 'light' : 'dark'); } catch (e) { return; }
    obrazki.set(kl, url); const im = new Image(); im.src = url; im.alt = ''; box.textContent = ''; box.append(im);
  });
  return box;
}
// Miniatura gotowej części: prawdziwa bryła (z wątku) obracana powoli nad nazwą; gdy jej nie ma — sama ikona
let miniStop = null, miniDla = null;
// miniatura wyniku od Claude'a: część albo cały model (zgłoszenie 3.12.2026: przy modelu pusta ramka wypychała guziki)
async function pokazMiniature(ma) {
  const cv = $('#claudeMini'); if (ma && miniDla === ma) return; miniDla = ma || null;
  if (miniStop) { miniStop(); miniStop = null; }
  cv.hidden = true; if (!ma) return;
  let siatka = null;
  if (ma.rodzaj === 'czesc') {
    const c = ma.czesc, kk = { ...kat, czesci: { ...kat.czesci, [c.id]: c } }, par = domyslne(c);
    const w = await bryly.czekaj('M:' + c.id + JSON.stringify(par), () => ({ prymitywy: brylaCzesci(kk, c, par), zaczepy: zaczepyCzesci(kk, c, par), gora: goraDruku(c) })); siatka = w && w.calosc;
  } else siatka = await siatkaModelu(ma.model);
  if (miniDla !== ma || !siatka || !siatka.t.length) return;
  cv.hidden = false; $('#claudeIkona').textContent = ''; miniStop = miniatura(cv, siatka, root.dataset.theme === 'light' ? 'light' : 'dark');
}
// jedna siatka z brył wszystkich części modelu, każda w swoim miejscu (do miniatury)
async function siatkaModelu(plik) {
  const m = new Model(kat); try { m.zPliku(JSON.parse(JSON.stringify(plik))); } catch (e) { return null; }
  const u = m.uklad(), v = [], t = [];
  for (const e of m.elementy) {
    if (m.czesc(e).lacznik && e.typ !== 'os') continue;
    const s = await brylaEl(m, e); if (!s) continue; const mm = u.get(e.id).m, o = v.length / 3;
    for (let i = 0; i < s.v.length; i += 3) { const p = punkt(mm, [s.v[i], s.v[i + 1], s.v[i + 2]]); v.push(p[0], p[1], p[2]); }
    for (const k of s.t) t.push(k + o);
  }
  return { v: new Float32Array(v), t: new Uint32Array(t) };
}
async function claudeBierz() {
  const m = claudeMa; if (!m) return;
  if (m.rodzaj === 'czesc') {
    const w = await api.partSave(m.czesc); if (!w || w.error) { toast(_t('Nie udało się zapisać części')); return; }
    kat.czesci[m.czesc.id] = m.czesc; claudeMa = null; polka(); toggleClaude(false); toast(_t('Nowa część jest na półce') + ': ' + _t(m.czesc.nazwa));
  } else {
    toggleClaude(false);
    kolej(async () => { if (!(await pytaj())) return;
      // części dorobione do pojazdu idą na półkę („Moje części”) razem z nim
      // id zajęte w międzyczasie przez inną część (np. z otwartego pliku): część dostaje nowe id, a model idzie za nią
      const plikM = JSON.parse(JSON.stringify(m.model)); let zle = 0;
      for (const c0 of m.nowe || []) {
        let c = c0;
        if (kat.czesci[c.id] && JSON.stringify(kat.czesci[c.id]) !== JSON.stringify(c)) {
          let n = 2, id; do { const k = '-' + n++; id = c0.id.slice(0, 31 - k.length) + k; } while (kat.czesci[id]);
          c = { ...c0, id };
          for (const e of [...plikM.elementy, ...((plikM.naped && plikM.naped.schowek) || [])]) if (e.typ === c0.id) e.typ = id;
          plikM.czesci = (plikM.czesci || []).map(x => (x.id === c0.id ? c : x));
        }
        if (kat.czesci[c.id]) continue;
        const w = await api.partSave(c); if (w && !w.error) kat.czesci[c.id] = c; else zle++;
      }
      if (zle) toast(_t('Nie udało się zapisać części'));
      if ((m.nowe || []).length) polka();
      m.model = plikM;
      if (wczytaj(JSON.stringify(m.model), null)) { nazwaWlasna = m.nazwa; zapisany = false; tytul(); sesja(); claudeMa = null; } });
  }
}
async function usunWlasna(id, b) {
  if (model.elementy.some(e => e.typ === id)) { zagraj(b, 'nie'); claudeKomunikat([], _t('Ta część jest w modelu — najpierw ją z niego usuń')); return; }
  await api.partDelete(id); delete kat.czesci[id]; if (reka === id) ustawReke(null); polka(); claudeRysuj();
}
function toggleClaude(v) {
  const m = $('#claudeModal'); if (v === !m.hidden) return;
  if (v) { closeMenu(); ustawReke(null); claudeBack = document.activeElement; m.hidden = false; claudeKomunikat([], ''); claudeRysuj().then(() => { const p = !$('#claudeForm').hidden ? $('#claudeOpis') : !$('#claudeKlucz').hidden ? $('#kluczIn') : $('#claudeClose'); p.focus({ focusVisible: false }); }); }
  else { m.hidden = true; $('#kluczIn').value = ''; if (claudeBack && claudeBack !== document.body && claudeBack.isConnected) claudeBack.focus({ focusVisible: false }); else document.activeElement.blur(); claudeBack = null; }
}
segInit($('#claudeCo'));
$('#claudeCo').onclick = e => { const b = e.target.closest('button'); if (b && !claudeTrwa) { claudeCo = b.dataset.c; claudeMa = null; claudeKomunikat([], ''); claudeRysuj(); } };
$('#claudeClose').onclick = () => toggleClaude(false);
$('#claudeModal .scrim').onclick = () => toggleClaude(false);
$('#claudeWyslij').onclick = claudeWyslij;
// guziki karty Claude'a: trwające zamówienie albo gotowy, niewzięty wynik zostaje (zapytanie jest już opłacone)
const otworzClaude = co => { otworzSzuflade(null); if (!claudeTrwa && !claudeMa && claudeCo !== co) { claudeCo = co; claudeKomunikat([], ''); } toggleClaude(true); };
$('#claudeBierz').onclick = claudeBierz;
$('#claudeOdrzuc').onclick = () => { claudeMa = null; claudeKomunikat([], ''); claudeRysuj(); };
$('#claudePrzerwij').onclick = () => { if (!claudeTrwa) return; claudeNr++; claudeTrwa = false; czekanie(false); claudeKomunikat([], _t('Przerwane')); claudeRysuj(); };
// klucz wpisuje użytkownik; z okna idzie prosto do procesu głównego i nie jest nigdzie pokazywany ani zapamiętywany w oknie
$('#kluczOk').onclick = async () => {
  const k = $('#kluczIn').value.trim(), w = await api.claudeKeySet(k); $('#kluczIn').value = '';
  if (!w || w.error) { zagraj($('#kluczOk'), 'nie'); toast(_t(w && w.error === 'szyfrowanie' ? 'Ten system nie pozwala bezpiecznie zapisać klucza' : 'To nie wygląda na klucz API Claude')); return; }
  claudeRysuj().then(() => $('#claudeOpis').focus());
};
$('#kluczUsun').onclick = async () => { await api.claudeKeyClear(); claudeMa = null; claudeRysuj(); };

/* ---------- aktualizacje ---------- */
let upd = { state: 'idle' };
const UPDERR = { network: 'brak połączenia', incomplete: 'pobrany plik jest niepełny', checksum: 'pobrany plik jest uszkodzony', disk: 'nie udało się zapisać pliku' };
function updShow(s) {
  upd = { ...s };
  const b = $('#setBtn'), on = /^(available|downloading|ready|opened)$/.test(upd.state);
  b.classList.toggle('upd', on);
  if (on) b.dataset.tip2 = _t('Nowa wersja') + ' ' + upd.version; else delete b.dataset.tip2;
  refreshMenu(b, settingsRows());
}
async function checkUpdates() {
  toast(_t('Sprawdzam aktualizacje…'));
  let s; try { s = await api.updateCheck(); } catch (e) { s = { state: 'error' }; }
  updShow({ ...upd, ...s });
  if (s.state === 'available') toast(_t('Dostępna wersja') + ' ' + s.version + ', ' + _t('zainstalujesz ją w ustawieniach'));
  else if (s.state === 'none') toast(_t('Nie ma nowszej wersji'));
  else if (s.state === 'error') toast(_t('Nie udało się sprawdzić aktualizacji'));
}
api.onUpdateStatus(s => {
  const failed = s.error && /^(downloading|ready)$/.test(upd.state);
  updShow(s);
  if (failed) toast(_t('Nie udało się pobrać aktualizacji') + ': ' + _t(UPDERR[s.error] || UPDERR.network));
});
api.updateGet().then(updShow);

/* ---------- ustawienia ---------- */
function settingsRows() {
  const theme = (t, m) => ({ t, on: themeMode === m, f: () => setTheme(m) });
  const rows = [
    theme(_t('Jasny motyw'), 'light'), theme(_t('Ciemny motyw'), 'dark'), theme(_t('Motyw jak w systemie'), 'system'), '-',
    { t: _t('Skróty klawiszowe'), k: '?', f: () => toggleKeys(true) }, { t: _t('Dopasowanie otworów…'), f: () => toggleDop(true) }, { t: _t('Zamów u Claude\'a…'), f: () => toggleClaude(true) }, '-',
    { t: 'Polski', on: _lang === 'pl', f: () => changeLang('pl') }, { t: 'English', on: _lang === 'en', f: () => changeLang('en') }, '-',
    { info: 'Klocki ' + (upd.current || '') },
  ];
  const inst = () => api.updateInstall();
  if (upd.state === 'available') rows.push({ t: _t('Zainstaluj wersję') + ' ' + upd.version, acc: true, f: inst });
  else if (upd.state === 'downloading') rows.push({ info: _t('Pobieram wersję') + ' ' + upd.version + (upd.size ? ': ' + Math.min(100, Math.round((upd.got || 0) / upd.size * 100)) + '%' : '') });
  else if (upd.state === 'ready') rows.push({ info: _t('Instaluję…') });
  else if (upd.state === 'opened') rows.push({ t: _t('Przeciągnij Klocki do Programów'), acc: true, f: inst });
  else rows.push({ t: _t('Sprawdź aktualizacje'), f: checkUpdates });
  return rows;
}
$('#setBtn').onclick = e => { zagraj($('#setBtn'), 'tak'); toggleMenu($('#setBtn'), settingsRows(), e.detail === 0); };

/* ---------- skróty ---------- */
function keysFill() {
  const drag = isMac ? '⇧ ' : 'Shift + ';
  const groups = [
    [_t('Plik'), [[_t('Nowy model'), keyText('mod+N')], [_t('Otwórz…'), keyText('mod+O')], [_t('Zapisz'), keyText('mod+S')], [_t('Zapisz jako…'), keyText('mod+shift+S')]]],
    [_t('Model'), [[_t('Cofnij'), keyText('mod+Z')], [_t('Ponów'), isMac ? keyText('mod+shift+Z') : keyText('mod+Y')], [_t('Obróć o 90°'), 'R'], [_t('Lustro'), 'M'], [_t('Powiel'), 'D'], [_t('Zamień na…'), 'X'], [_t('Przenieś'), 'G'], [_t('Przesuń o otwór'), '← ↑ ↓ →'], [_t('Przypnij innym otworem'), ', .'], [_t('Niech się obraca / na sztywno'), 'O'], [_t('Zepnij z inną częścią'), 'P'], [_t('Usuń zaznaczony element'), keyText('Backspace')], [_t('Odłóż część, odznacz'), 'Esc']]],
    [_t('Widok'), [[[_t('Buduj'), _t('Jedź'), _t('Do druku')].join(', '), '1, 2, 3'], [_t('Start') + ' / ' + _t('Stop'), _t('spacja')], [_t('Zapisz 3MF'), keyText('mod+E')], [_t('Pokaż wszystko'), 'Z'], [_t('Skróty klawiszowe'), '?']]],
    [_t('Mysz'), [[_t('Wybór, przypięcie części'), _t('kliknięcie')], [_t('Obrót'), _t('przeciąganie lewym lub środkowym przyciskiem')], [_t('Przesuwanie'), _t('prawy przycisk') + ', ' + drag + _t('przeciąganie')], [_t('Przybliżanie'), _t('kółko')]]],
    [_t('Gładzik'), [[_t('Obrót'), _t('dwa palce')], [_t('Przesuwanie'), drag + _t('dwa palce')], [_t('Przybliżanie'), _t('szczypanie')]]],
  ];
  const list = $('#keysList'); list.textContent = '';
  for (const [name, rows] of groups) {
    const h = document.createElement('div'); h.className = 'gh'; h.textContent = name; list.append(h);
    for (const [t, k] of rows) { const r = document.createElement('div'), s = document.createElement('span'), kb = document.createElement('kbd'); r.className = 'k'; s.textContent = t; kb.textContent = k; r.append(s, kb); list.append(r); }
  }
}
let keysBack = null;
function toggleKeys(v) {
  const m = $('#keysModal'); if (v === !m.hidden) return;
  if (v) { closeMenu(); keysBack = document.activeElement; keysFill(); m.hidden = false; $('#keysClose').focus({ focusVisible: false }); }
  else { m.hidden = true; if (keysBack && keysBack !== document.body) keysBack.focus({ focusVisible: false }); else document.activeElement.blur(); keysBack = null; }
}
$('#keysClose').onclick = () => toggleKeys(false);
$('#keysModal .scrim').onclick = () => toggleKeys(false);
addEventListener('keydown', e => {
  const keys = !$('#keysModal').hidden, t = e.target instanceof Element ? e.target : document.body;
  if (e.key === 'Escape') { if (menuOpen()) closeMenu(true); else if (galeriaOtwarta) galeriaPokaz(false); else if (keys) toggleKeys(false); else if (!$('#dopModal').hidden) toggleDop(false); else if (!$('#claudeModal').hidden) toggleClaude(false); else if (szuflada) otworzSzuflade(null); else if (spinam) { spinam = null; pokaz(); } else if (reka) ustawReke(null); else if (zaz != null && tryb === 'buduj') zaznacz(null); return; }
  if (keys && e.key === 'Tab') { e.preventDefault(); $('#keysClose').focus(); return; }
  if (t.closest && t.closest('#szuflada input')) { if (e.key === 'Escape') otworzSzuflade(null); return; }   // pisanie w polu „Szukaj” nie uruchamia skrótów
  if (!$('#claudeModal').hidden) {   // w okienku Claude'a działa zwykłe pisanie; Tab krąży po jego polach
    if (e.key === 'Tab') { const l = [...$('#claudeModal').querySelectorAll('button, input, textarea')].filter(x => x.offsetParent !== null && !x.disabled), i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); }
    else if (e.key === 'Enter' && (isMac ? e.metaKey : e.ctrlKey) && !$('#claudeForm').hidden) { e.preventDefault(); claudeWyslij(); }
    return;
  }
  if (!$('#dopModal').hidden) {   // fokus zostaje w okienku; pozostałe skróty czekają
    if (e.key === 'Tab') { const l = [...$('#dopModal').querySelectorAll('button, .paski')], i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus(); }
    return;
  }
  const mod = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey, k = e.key.toLowerCase();
  if (mod && !e.altKey) {
    const c = k === 'n' && !e.shiftKey ? 'new' : k === 'o' && !e.shiftKey ? 'open' : k === 's' ? (e.shiftKey ? 'save-as' : 'save') : k === 'e' && !e.shiftKey ? 'export-3mf' : null;
    const h = k === 'z' ? (e.shiftKey ? 'redo' : 'undo') : k === 'y' && !isMac && !e.shiftKey ? 'redo' : null;
    if (c) { e.preventDefault(); if (!e.repeat && !modal()) { closeMenu(); POLECENIA[c](); } }
    if (h) { e.preventDefault(); if (!modal()) { closeMenu(); POLECENIA[h](); } }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || t.matches('input')) return;
  if (e.key === '?') { toggleKeys(!keys); e.preventDefault(); return; }
  if (keys || menuOpen() || !viewer) return;
  if (k === 'z') viewer.fit();
  else if (k === '1') ustawTryb('buduj'); else if (k === '2') ustawTryb('jedz'); else if (k === '3') ustawTryb('druk');
  else if (tryb === 'buduj' && e.key === ' ') { e.preventDefault(); krecSam(!sam); }
  else if (tryb === 'jedz') { if (e.key === ' ') { e.preventDefault(); $('#glowny').click(); } return; }   // spacja jak główny guzik (także „Popchnij”)
  else if (tryb === 'druk') return;
  else if ((e.key === 'Backspace' || e.key === 'Delete') && zaz != null) { e.preventDefault(); usun(); }
  else if (zaz != null && e.key.startsWith('Arrow')) { e.preventDefault(); przesunO(...{ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]); }
  else if (zaz != null && (e.key === ',' || e.key === '.')) zmienOtwor(e.key === ',' ? -1 : 1);
  else if (zaz != null && k === 'x') zamienMenu();
  else if (reka && !rekaPrzenies && k === 'r') { rekaObrot = (rekaObrot + 1) % 4; duchPam.clear(); const i = viewer.najechane; viewer.podswietl(-1); if (i >= 0) viewer.podswietl(i); }
  else if (zaz != null && k === 'r') obroc(); else if (zaz != null && k === 'm') lustro(); else if (zaz != null && k === 'd') powiel(); else if (zaz != null && k === 'g') przenies(); else if (zaz != null && k === 'o') luz(); else if (zaz != null && k === 'p') zepnij();
});

/* ---------- start ---------- */
translateDom(); api.lang(_lang); applyTheme(); polka(); segInit($('#tryby')); glowny();
for (const b of $('#tryby').querySelectorAll('button')) { b.classList.toggle('on', b.dataset.m === tryb); b.setAttribute('aria-pressed', String(b.dataset.m === tryb)); }
// Najpierw wraca ostatnia praca (model z sesji; plik tylko wtedy, gdy wolno go dalej zapisywać), a dopiero potem
// otwiera się plik z dwukliku — przez pytanie o zapis, więc niezapisany model nie ginie.
async function start() {
  const r = await api.ready();
  let s = null; try { s = JSON.parse(store.get('sesja', 'null')); } catch (e) {}
  if (s && s.model) {
    try { model.zPliku(s.model); } catch (e) { model.zPliku({ format: FORMAT, wersja: WERSJA, elementy: [] }); }
    plik = s.plik && s.plik.path && (await api.allowRecent(s.plik.path)) ? s.plik : null;
    zapisany = !!(s.zapisany && plik);
  }
  // gdyby zapamiętanego modelu nie dało się pokazać, program startuje pusty, zamiast stanąć
  try { odswiez(); } catch (e) { errors.push('start: ' + e.message); model.zPliku({ format: FORMAT, wersja: WERSJA, elementy: [] }); plik = null; zapisany = true; odswiez(); }
  return r.open;
}
const naStart = await kolej(start);
if (viewer) trybKrec(true);   // w „Buduj” ruchome części da się od razu łapać i kręcić
if (naStart) otworzSciezke(naStart);

/* ---------- polecenia testowe ---------- */
window.klockiTest = {
  state: () => ({ elementy: model.elementy.length, czesci: czesciowe().length, zaz, reka, plik, zapisany, cofnij: cofnij.length, ponow: ponow.length,
    theme: root.dataset.theme, lang: _lang, errors: [...errors], klatki: viewer ? viewer.frames : 0, panel: !$('#panel').hidden, menu: menuOpen() }),
  model, kat, viewer, bryly, druk, mech, tryb: ustawTryb, jazda: () => jazda && { ...jazda.s, tor: jazda.tor, jedzie: !!jRaf }, wynik: () => ({ gwiazdki: jGwiazd, droga: Math.round(jMax), rada: jRada, rekord: rekordy()[kluczRekordu()] || 0, widac: !$('#jWynik').hidden }), tor: id => { jTor = id; if (tryb === 'jedz') trybJedz(true); }, jazdaRuch, krecSam, krec: (id, d) => { const w = mech.wirnik(id); return w ? krecO(w, d) : false; },
  mechStan: () => ({ wirniki: mech.wirniki.size, zazebienia: mech.zazebienia.length, konflikty: mech.konflikty.map(k => k.rodzaj), sam: !!sam, lista: [...document.querySelectorAll('#mLista .mw')].map(d => d.textContent) }),
  wez: (typ, par) => { wezDoReki(typ, przyciskTypu(typ)); if (par && reka === typ) { rekaPar = par; miejscaPam = null; pokaz(); } }, szuflada: id => { otworzSzuflade(id); return [...document.querySelectorAll('#szuflada .sz')].map(b => b.dataset.typ); },
  miejsca: () => miejscaReki().map(x => x.el.id + '|' + x.z.id + (x.strona ? '|' + x.strona : '')),
  obroc, lustro, powiel, przenies, przesunO, zmienOtwor, zamien, zamienniki: () => { const el = model.el(zaz); return el ? model.zamienniki(el) : []; }, luz, zepnij, spnijKlik, spinam: () => spinam && { etap: spinam.a ? 2 : 1, ile: (spinam.a ? spinam.cele : spinam.moje).length },
  przypnij: i => viewer.onPick({ miejsce: i }),
  kliknij: el => viewer.onPick(el == null ? null : { el }),
  parametr: (id, v) => { const el = model.el(zaz); if (el) zmien(() => model.ustawParametr(el, id, v)); },
  zapisz: jako => zapiszPlik(!!jako), otworz, otworzSciezke, plikMenu: () => plikMenu({ detail: 1 }),
  losuj: losujModel, gotowy: otworzGotowy,
  usun, cofnij: () => historia(true), ponow: () => historia(false), nowy, wczytaj: t => wczytaj(t, null), tekst: stanModelu,
  claude: toggleClaude, claudeWyslij, claudeBierz, claudeStan: () => ({ trwa: claudeTrwa, ma: claudeMa && { rodzaj: claudeMa.rodzaj, nazwa: claudeMa.nazwa }, stan: $('#claudeStan').textContent, bledy: [...document.querySelectorAll('#claudeBledy .ostrz')].map(d => d.textContent), wlasne: wlasne().map(c => c.id) }),
  baza: b => { if (b) ustawBaze(b); return baza; },
  tempo: v => { if (v !== undefined) { tempo = v; glowny(); } return tempo; },
  najedz: i => { viewer.podswietl(-1); viewer.podswietl(i); return viewer.duch.children.length; }, gaz: g => { if (g !== undefined) { gaz = g; ustawGaz(); } return gaz; }, tyl: () => { przelaczTyl(); return wstecz; }, silnik: przelaczSilnik, silniki: () => silniki().map(x => ({ el: x.el.id, obroty: x.obroty, v: x.v })), zwolnienie: () => zwolnienie,
  theme: setTheme, lang: changeLang, keys: toggleKeys, dop: toggleDop, dopasowanie: (o, k) => { if (o !== undefined) dop.otwor = o; if (k !== undefined) dop.krzyz = k; zastosujDopasowanie(true); return { ...dop }; }, probka: zapiszProbke, settings: () => toggleMenu($('#setBtn'), settingsRows()),
};

// Sprawdzian prawdziwego programu: uruchamia Klocki w Electronie na tymczasowych ustawieniach, bez sieci, i przez port
// narzędzi programisty wykonuje scenariusz poleceniami window.klockiTest. Sprawdza to, czego nie widać w przeglądarce:
// własny adres klocki://, CSP i wątek brył (WebAssembly).
// node scripts/sprawdzian-program.mjs [ścieżka do Electrona]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const R = fileURLToPath(new URL('..', import.meta.url));
const electron = process.argv[2] || join(R, '..', 'modo', 'node_modules', 'electron', 'dist', 'Electron.app', 'Contents', 'MacOS', 'Electron');
const dane = mkdtempSync(join(tmpdir(), 'klocki-sprawdzian-')), port = 9300 + Math.floor(Math.random() * 400);
const p = spawn(electron, [R, '--remote-debugging-port=' + port], { env: { ...process.env, KLOCKI_SPRAWDZIAN: '1', KLOCKI_DANE: dane }, stdio: 'ignore' });
const koniec = kod => { try { p.kill(); } catch (e) {} try { rmSync(dane, { recursive: true, force: true }); } catch (e) {} process.exit(kod); };
const czekaj = ms => new Promise(r => setTimeout(r, ms));

const SCENARIUSZ = `(async () => {
  const czekaj = ms => new Promise(r => setTimeout(r, ms)), T = window.klockiTest, w = {};
  if (!T) return { blad: 'brak klockiTest' };
  const daj = (typ, f, par) => { T.wez(typ, par); const m = T.miejsca(), i = m.indexOf(f); if (i < 0) throw new Error('brak miejsca ' + f + ' dla ' + typ); T.przypnij(i); return T.state().zaz; };
  T.wez('kadlub'); daj('kolo', '1|bok:0');
  const o1 = daj('os', '1|bok:6'); T.parametr('dlugosc', 12); const o2 = daj('os', '1|bok:8'); T.parametr('dlugosc', 12);
  const g1 = daj('zebatka', o1 + '|poz:7'); T.parametr('zeby', 8); daj('zebatka', o2 + '|poz:7'); const kr = daj('korba', o1 + '|poz:-7', { rodzaj: 'otwor', dl: 2 });   // krótka: dłuższa zahacza o koło (ścisłe sprawdzanie kolizji)
  daj('kabina', '1|gora:2:2'); T.kliknij(null);
  for (let i = 0; i < 100 && T.bryly.wyniki.size < 4; i++) await czekaj(100);
  w.bryly = T.bryly.wyniki.size; w.watekPadl = T.bryly.padl; w.pelne = [...T.bryly.wyniki.values()].filter(Boolean).length;
  T.tryb('krec'); const k0 = T.model.el(o2).kat; T.krec(kr, 90); w.obrot = Math.round((((T.model.el(o2).kat - k0) % 360) + 540) % 360 - 180); w.mech = T.mechStan();
  T.tryb('druk'); await T.druk.gotowe(); const d = T.druk.stan(); w.druk = { gotowe: d.gotowe, plyt: d.plyt, sztuk: d.sztuk, bledy: d.bledy };
  w.claude = await api.claudeStatus(); w.pytanieBezKlucza = await api.claudeAsk('x', [{ role: 'user', content: 'x' }]); w.wlasne = (await api.partsList()).length;
  // zgłoszone 3.12.2026: „Nowy model” w zakładce Jedź — maszyna znikała i już się nie pojawiała (pusty model psuł kamerę)
  const lazik = await (await fetch('katalog/modele/lazik.klocki')).text(), cala = () => T.viewer.cam.position.toArray().every(Number.isFinite);
  T.wczytaj(lazik); T.tryb('jedz'); await czekaj(300); await T.nowy(); await czekaj(300);
  w.pustyWJedz = { kamera: cala(), galeria: !document.querySelector('#pusto').hidden };
  T.wczytaj(lazik); T.tryb('jedz'); await czekaj(300); w.poPustym = { kamera: cala(), jedzie: !!(T.jazda() && Number.isFinite(T.jazda().x)) };
  await T.nowy(); T.tryb('jedz'); await czekaj(200); w.jedzBezMaszyny = { kamera: cala(), galeria: !document.querySelector('#pusto').hidden };
  // zgłoszone 3.12.2026: górny pasek zasłaniał wybór toru — każdy guzik toru musi dać się kliknąć
  T.wczytaj(lazik); T.tryb('jedz'); await czekaj(300);
  w.tory = [...document.querySelectorAll('#jTor button')].map(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && b.contains(e); });
  document.querySelectorAll('#jTor button')[1].click(); await czekaj(200); w.torPoKliknieciu = T.jazda().tor;
  // podgląd części przed przypięciem: najechanie na miejsce pokazuje sylwetkę, model się nie zmienia
  T.tryb('buduj'); T.wczytaj(lazik); await czekaj(200); { const n0 = T.model.elementy.length; T.wez('antena'); const ile = T.miejsca().length, duch = T.najedz(0), po = T.model.elementy.length, zgas = T.najedz(-1); w.duch = { ile, duch, zmiana: po - n0, zgas }; T.kliknij(null); }
  T.tryb('jedz'); await czekaj(300);
  // łańcuch i koło pasowe z ręki, jak dziecko (zgłoszone przez recenzenta: koła pasowego nie dało się postawić z półki)
  { await T.wczytaj(JSON.stringify({ format: 'klocki', wersja: 4, elementy: [], polaczenia: [] })); T.tryb('buduj'); await czekaj(200); T.wez('belka'); T.przypnij(0);
    const b = T.model.elementy[0].id; T.kliknij(b); T.parametr('dl', 15); const os = z => { T.wez('os', { dlugosc: 4 }); const m = T.miejsca(), i = m.findIndex(k => k === b + '|' + z || k.startsWith(b + '|' + z + '|')); if (i >= 0) T.przypnij(i); else w.lancuchMiejsca = [z, m.length, ...m.slice(-4)]; return T.model.elementy.find(e => e.typ === 'os' && e.zaczepRodzica === z); };
    const naOs = (o, typ, par) => { T.wez(typ, par); const i = T.miejsca().findIndex(k => k.startsWith(o.id + '|')); if (i >= 0) T.przypnij(i); return T.model.elementy.find(e => e.typ === typ && e.rodzic === o.id); };
    const o1 = os('otw:1'), o2 = os('otw:8'), o3 = os('otw:12');
    const z1 = o1 && naOs(o1, 'zebatka', { zeby: 8 }), z2 = o2 && naOs(o2, 'zebatka', { zeby: 24 }), kp = o3 && naOs(o3, 'kolo-pasowe');
    T.wez('lancuch'); const m1 = T.miejsca(), i1 = z1 ? m1.findIndex(k => k.startsWith(z1.id + '|')) : -1; if (i1 >= 0) T.przypnij(i1);
    const i2 = z2 ? T.miejsca().findIndex(k => k.startsWith(z2.id + '|')) : -1; if (i2 >= 0) T.przypnij(i2);
    w.lancuch = { el: T.model.elementy.map(e => e.typ + ':' + e.zaczepRodzica + JSON.stringify(e.parametry)), mm: w.lancuchMiejsca, osie: !!(o1 && o2 && o3), zebatki: !!(z1 && z2), koloPasowe: !!kp, pasy: T.model.pasy.map(p => p.rodzaj), mech: T.mechStan().zazebienia }; T.kliknij(null); }
  T.wczytaj(lazik); T.tryb('jedz'); await czekaj(300);
  // zabawka bez silnika: główny guzik „Popchnij” w Jedź popycha maszynę
  T.tor('plasko'); await czekaj(1500); { const g = document.querySelector('#glowny'), x0 = T.jazda().x; const napis = g.textContent; g.click(); let ruszyla = false; for (let i = 0; i < 40 && !ruszyla; i++) { await czekaj(100); ruszyla = Math.abs(T.jazda().x - x0) > 100; } w.popchnij = { napis, ruszyla }; }   // czeka do 4 s: okno sprawdzianu bywa wolne
  // bateria (Michał, 3.12.2026): auto na baterię rusza; bez pojemnika silnik stoi, Start jest wyszarzony z podpowiedzią
  T.tryb('buduj'); T.wczytaj(await (await fetch('katalog/modele/auto.klocki')).text()); await czekaj(300);
  { const g = document.querySelector('#glowny'), bat = T.model.elementy.find(e => e.typ === 'bateria-aaa'), v = { silnik: T.model.elementy.filter(e => e.typ === 'silnik').length, bateria: !!bat, start: !g.disabled, napedy: T.silniki().length, przelacznik: getComputedStyle(document.querySelector('#silBtn')).display };
    if (bat) { T.kliknij(bat.id); T.usun(); await czekaj(300); v.bezStart = g.disabled; v.tip = g.dataset.tip || ''; v.bezNapedow = T.silniki().length; T.cofnij(); await czekaj(300); v.wraca = !g.disabled; }
    w.bateria = v; }
  // pętla zabawy (4.12.2026): w Jedź gwiazdki za drogę (pierwsza po 30 cm), rekord zostaje; w Buduj karty wyniku nie ma
  { T.tor('plasko'); T.tryb('jedz'); let g = 0; for (let i = 0; i < 100 && g < 1; i++) { await czekaj(100); g = T.wynik().gwiazdki; }
    const wy = T.wynik(), gw = document.querySelectorAll('#jGw svg.on').length, droga = document.querySelector('#jDroga').textContent; T.tryb('buduj'); await czekaj(100);
    w.gwiazdki = { ...wy, gw, droga, poBuduj: !document.querySelector('#jWynik').hidden }; }
  // do tyłu (4.12.2026): przełącznik w trakcie jazdy zawraca maszynę; wyłączony — jedzie jak przedtem
  { T.tor('plasko'); T.tryb('jedz'); await czekaj(1500); const x0 = T.jazda().x; await czekaj(1000); const x1 = T.jazda().x;
    const b = document.querySelector('#tylBtn'), widac = !b.hidden; const wl = T.tyl(); await czekaj(2500); const x2 = T.jazda().x; await czekaj(1000); const x3 = T.jazda().x;
    const wcis = b.getAttribute('aria-pressed'); const wyl = T.tyl(); T.tryb('buduj'); await czekaj(100);
    w.tyl = { widac, wl, wyl, wcis, przod: Math.round(x1 - x0), tyl: Math.round(x3 - x2) }; }
  // galeria mieści się bez przewijania
  // zgłoszenie 3.12.2026: „Losuj maszynę” w galerii otwartej nad modelem musi galerię zamknąć
  T.wczytaj(lazik); await czekaj(200); document.querySelector('#nowyBtn').click(); await czekaj(200); { const przed = !document.querySelector('#pusto').hidden; document.querySelector('#galeria .gduzy.los').click(); await czekaj(800); w.losujZGalerii = { przed, po: !document.querySelector('#pusto').hidden, n: T.model.elementy.length }; }
  { const p = document.querySelector('#pastylka').getBoundingClientRect(), ost = [...document.querySelectorAll('#pastylka > *')].filter(e => getComputedStyle(e).display !== 'none').pop().getBoundingClientRect(); w.pasekKoniec = Math.round(p.right - ost.right); }
  // pusty model wczytany bez pytania o zapis (nowy() otworzyłby okienko systemowe)
  // zgłoszone 3.12.2026: „Zacznij od zera” w galerii nic nie robiło (pusty model od razu wracał do galerii)
  { T.wczytaj(JSON.stringify({ format: 'klocki', wersja: 4, elementy: [] })); T.tryb('buduj'); await czekaj(300);
    const zero = document.querySelector('#galeria .gduzy.zero'); zero.click(); await czekaj(500);
    const v = { galeria: !document.querySelector('#pusto').hidden, polka: !document.querySelector('#polka').hidden && document.querySelector('#polka').getBoundingClientRect().width > 0 };
    T.wez('belka'); T.przypnij(0); await czekaj(100); v.czesc = T.model.elementy.length;
    T.wczytaj(JSON.stringify({ format: 'klocki', wersja: 4, elementy: [] })); await czekaj(200); zero.click(); await czekaj(300);
    document.querySelector('#nowyBtn').click(); await czekaj(300); v.maszynyWraca = !document.querySelector('#pusto').hidden; w.odZera = v; }
  // pojazd z dorobioną częścią: krok części na ekranie czekania, po „Otwórz model” część jest na półce
  { const zeb = await (await fetch('katalog/czesci/zebatka.json')).json(); zeb.id = 'dorobiona-zebatka'; zeb.nazwa = 'Dorobiona zębatka'; delete zeb.pochodzenie;
    const P = String.fromCharCode(96).repeat(3), odp = o => ({ text: P + 'json\\n' + JSON.stringify(o) + '\\n' + P });
    const plan = { nazwa: 'Pojazd z dorobioną', kroki: [{ id: 'a', typ: 'belka', parametry: { dl: 7 } }, { id: 'o', typ: 'os', na: 'a', zaczep: 'otw:3', parametry: { dlugosc: 4 } }, { typ: 'dorobiona-zebatka', na: 'o', zaczep: 'poz:2' }] };
    let kroki = 0; T.claudeUdawaj = async system => { await czekaj(300); kroki = Math.max(kroki, document.querySelectorAll('#claudeKroki li').length);
      return /czego charakterystycznego/.test(system) ? odp({ brakujace: [{ nazwa: 'Dorobiona zębatka', opis: 'zębatka' }] }) : /FORMAT PRZEPISU CZĘŚCI/.test(system) ? odp(zeb) : odp(plan); };
    T.wczytaj(JSON.stringify({ format: 'klocki', wersja: 4, elementy: [] })); T.claude(true); await czekaj(300); const v = { formJest: !document.querySelector('#claudeForm').hidden };
    if (v.formJest) { document.querySelector('#claudeCo [data-c="model"]').click(); document.querySelector('#claudeOpis').value = 'pojazd z dorobioną zębatką'; T.claudeWyslij();
      let gotowe = false; for (let i = 0; i < 600 && !gotowe; i++) { await czekaj(100); gotowe = !document.querySelector('#claudeWynik').hidden || !!document.querySelector('#claudeBledy').textContent; }
      v.kroki = kroki; v.stan = document.querySelector('#claudeStan').textContent; v.bledy = document.querySelector('#claudeBledy').textContent.slice(0, 200); v.wynik = !document.querySelector('#claudeWynik').hidden;
      if (v.wynik) { await T.claudeBierz(); for (let i = 0; i < 40 && !T.model.elementy.length; i++) await czekaj(100); v.wModelu = T.model.elementy.some(e => e.typ === 'dorobiona-zebatka'); v.naPolce = !!document.querySelector('#polka [data-kat="moje"]'); } }
    w.dorabia = v; T.claudeUdawaj = null; T.claude(false); }
  // bazy w galerii: zakładka „Na baterię” pokazuje i losuje maszyny z baterią
  { T.baza('bateria'); T.wczytaj(JSON.stringify({ format: 'klocki', wersja: 4, elementy: [] })); await czekaj(400);
    const kafle = [...document.querySelectorAll('#galeria .gm')].length; await T.losuj(); await czekaj(400);
    w.bazy = { kafle, bateria: T.model.zasilany(), silnik: T.model.elementy.some(e => e.typ === 'silnik') }; T.baza('korba'); T.wczytaj(JSON.stringify({ format: 'klocki', wersja: 4, elementy: [] })); await czekaj(300);
    w.bazy.korbaKafle = [...document.querySelectorAll('#galeria .gm')].length; await T.losuj(); await czekaj(300); w.bazy.korbaSilnik = T.model.elementy.some(e => e.typ === 'silnik'); }
  // kostka obok „Maszyny” (Buduj i Jedź) i „Zamów część” na półce (prośby Michała 3.12.2026)
  { T.wczytaj(lazik); T.tryb('buduj'); await czekaj(200); const lb = document.querySelector('#losBtn'), widac = () => !lb.hidden && lb.getBoundingClientRect().width > 0;
    const v = { buduj: widac(), zamow: !!document.querySelector('#polka #claudeCzesc') }; T.tryb('druk'); v.druk = widac(); T.tryb('jedz'); await czekaj(300); v.jedz = widac();
    const n0 = T.model.doPliku(); lb.click(); for (let i = 0; i < 40 && JSON.stringify(T.model.doPliku()) === JSON.stringify(n0); i++) await czekaj(100);
    v.nowa = JSON.stringify(T.model.doPliku()) !== JSON.stringify(n0); await czekaj(500); v.jedzie = !!(T.jazda() && Number.isFinite(T.jazda().x)) && T.viewer.cam.position.toArray().every(Number.isFinite); w.losPasek = v; T.tryb('buduj'); }
  T.wczytaj(JSON.stringify({ format: 'klocki', wersja: 3, elementy: [] })); await czekaj(300); { const g = document.querySelector('#galeria'); w.galeria = { przewija: g.scrollHeight > g.clientHeight + 1, kafli: g.querySelectorAll('.gm').length, losuj: g.querySelectorAll('.gkost').length, duze: g.querySelectorAll('.gduzy').length, pasek: (() => { const p = document.querySelector('#pastylka'); const w = []; for (const t of ['buduj', 'jedz', 'druk', 'buduj']) { T.tryb(t); w.push(Math.round(p.getBoundingClientRect().width)); } return w; })() }; }
  // gaz: jedna stała, wolna prędkość (bez guzików w Jedź); wyższy gaz z polecenia sprawdzianu jedzie szybciej
  T.wczytaj(await (await fetch('katalog/modele/auto.klocki')).text()); T.tryb('jedz'); T.tor('plasko'); await czekaj(1500);
  { const g0 = T.gaz(), x0 = T.jazda().x; await czekaj(1000); const v1 = Math.abs(T.jazda().x - x0); T.gaz(100); const x1 = T.jazda().x; await czekaj(1000); const v2 = Math.abs(T.jazda().x - x1); T.gaz(10); w.gaz = { g0, v1: Math.round(v1), v2: Math.round(v2), guziki: document.querySelectorAll('#jGaz button').length }; }
  // wolniej / szybciej (Michał, 3.12.2026: zamiast żółwia): szybciej jedzie dalej, wolniej bliżej; na krańcach guzik wyszarzony
  { const wb = document.querySelector('#wolniejBtn'), sb = document.querySelector('#szybciejBtn'), widac = b => !b.hidden && b.getBoundingClientRect().width > 0, t = { g0: T.gaz() };
    const dystans = async () => { const x0 = T.jazda().x; await czekaj(1000); return Math.abs(T.jazda().x - x0); };
    for (let i = 0; i < 6; i++) sb.click(); await czekaj(300); t.max = T.gaz(); t.szybkoWyl = sb.classList.contains('wyl'); t.vSzybko = Math.round(await dystans());
    for (let i = 0; i < 8; i++) wb.click(); await czekaj(300); t.min = T.gaz(); t.wolnoWyl = wb.classList.contains('wyl'); t.vWolno = Math.round(await dystans());
    T.gaz(10); t.jedz = widac(wb) && widac(sb); T.tryb('buduj'); t.buduj = widac(sb); T.tryb('druk'); t.druk = widac(sb); T.tryb('jedz'); await czekaj(300); w.predkosc = t; }
  // czekanie na część od Claude'a (udawany Claude: oddaje przepis zębatki z katalogu po chwili)
  { const zeb = await (await fetch('katalog/czesci/zebatka.json')).json(); zeb.id = 'proba-zebatki'; delete zeb.pochodzenie;
    T.claudeUdawaj = async () => { await czekaj(400); const P = String.fromCharCode(96).repeat(3); return { text: P + 'json\\n' + JSON.stringify(zeb) + '\\n' + P }; };
    T.claude(true); await czekaj(300); const opis = document.querySelector('#claudeOpis'); const formJest = !document.querySelector('#claudeForm').hidden;
    if (formJest) { document.querySelector('#claudeCo [data-c="czesc"]').click(); opis.value = 'zębatka próbna'; T.claudeWyslij(); await czekaj(150); const widac = !document.querySelector('#claudeCzeka').hidden, kroki = document.querySelectorAll('#claudeKroki li').length;
      let gotowe = false; for (let i = 0; i < 300 && !gotowe; i++) { await czekaj(100); gotowe = !document.querySelector('#claudeWynik').hidden; }
      w.czekanie = { formJest, widac, kroki, gotowe, schowane: document.querySelector('#claudeCzeka').hidden, ikona: !!document.querySelector('#claudeIkona svg') || !document.querySelector('#claudeMini').hidden, mini: await (async () => { for (let i = 0; i < 50 && document.querySelector('#claudeMini').hidden; i++) await czekaj(100); return !document.querySelector('#claudeMini').hidden; })(), stan: document.querySelector('#claudeStan').textContent, bledy: document.querySelector('#claudeBledy').textContent.slice(0, 300) }; }
    else w.czekanie = { formJest };
    // gotowa część na półkę: w szufladzie „Moje części” ma miniaturę 3D
    if (formJest && w.czekanie.gotowe) { await T.claudeBierz(); await czekaj(300); document.querySelector('#polka [data-kat="moje"]').click(); let img = false; for (let i = 0; i < 50 && !img; i++) { await czekaj(100); img = !!document.querySelector('#szuflada .sz.mini .obr img'); } w.czekanie.szuflada = img; T.szuflada(null); }
    T.claudeUdawaj = null; T.claude(false); }
  // model od Claude'a: okienko wyniku ma miniaturę modelu, a nazwa i guziki mieszczą się w ramce (zgłoszenie 3.12.2026)
  { T.claudeUdawaj = async () => { await czekaj(300); const P = String.fromCharCode(96).repeat(3); return { text: P + 'json\\n' + JSON.stringify({ nazwa: 'Wieża próbna', kroki: [{ id: 'a', typ: 'belka', parametry: { dl: 7 } }, { id: 'b', typ: 'belka', na: 'a', zaczep: 'otw:3', strona: 1 }] }) + '\\n' + P }; };
    T.claude(true); await czekaj(300); const formJest = !document.querySelector('#claudeForm').hidden;
    if (formJest) { document.querySelector('#claudeCo [data-c="model"]').click(); document.querySelector('#claudeOpis').value = 'wieża próbna'; T.claudeWyslij();
      let gotowe = false; for (let i = 0; i < 300 && !gotowe; i++) { await czekaj(100); gotowe = !document.querySelector('#claudeWynik').hidden; }
      let mini = false; for (let i = 0; i < 80 && !mini; i++) { await czekaj(100); mini = !document.querySelector('#claudeMini').hidden; }
      const k = document.querySelector('#claudeWynik').getBoundingClientRect(), b = document.querySelector('#claudeBierz').getBoundingClientRect(), n = document.querySelector('#claudeNazwa').getBoundingClientRect();
      w.claudeModel = { gotowe, mini, miesci: b.right <= k.right + 0.5 && n.right <= k.right + 0.5 && b.bottom <= k.bottom + 0.5, bledy: document.querySelector('#claudeBledy').textContent.slice(0, 300) }; }
    else w.claudeModel = { formJest };
    T.claudeUdawaj = null; T.claude(false); }
  T.tryb('buduj'); w.adres = location.href; w.czcionki = [...document.fonts].map(f => f.family + ':' + f.status); w.bledy = T.state().errors;
  return w;
})()`;

try {
  let cel = null;
  for (let i = 0; i < 100 && !cel; i++) { await czekaj(200); try { cel = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find(x => x.type === 'page'); } catch (e) {} }
  if (!cel) throw new Error('program się nie uruchomił');
  await czekaj(1500);
  const ws = new WebSocket(cel.webSocketDebuggerUrl);
  await new Promise((ok, zle) => { ws.onopen = ok; ws.onerror = () => zle(new Error('brak połączenia z programem')); });
  const wynik = await new Promise((ok, zle) => {
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) (m.result && m.result.exceptionDetails ? zle(new Error(m.result.exceptionDetails.exception.description)) : ok(m.result.result.value)); };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: SCENARIUSZ, awaitPromise: true, returnByValue: true } }));
    setTimeout(() => zle(new Error('scenariusz trwa za długo')), 150000);
  });
  if (!wynik || wynik.blad || !wynik.pustyWJedz) { console.log('Scenariusz przerwany: ' + JSON.stringify(wynik).slice(0, 600)); koniec(1); }
  const zle = [];
  const ok = (w, opis) => { if (!w) zle.push(opis); };
  ok(wynik.pustyWJedz.kamera && wynik.pustyWJedz.galeria, '„Nowy model” w Jedź wraca do galerii i nie psuje widoku: ' + JSON.stringify(wynik.pustyWJedz));
  ok(wynik.poPustym.kamera && wynik.poPustym.jedzie, 'po „Nowym modelu” następna maszyna jedzie i ją widać: ' + JSON.stringify(wynik.poPustym));
  ok(wynik.jedzBezMaszyny.kamera && wynik.jedzBezMaszyny.galeria, '„Jedź” bez maszyny zostaje przy galerii: ' + JSON.stringify(wynik.jedzBezMaszyny));
  ok(wynik.lancuch && wynik.lancuch.zebatki && wynik.lancuch.koloPasowe && wynik.lancuch.pasy.join() === 'lancuch', 'łańcuch i koło pasowe da się założyć z półki: ' + JSON.stringify(wynik.lancuch));
  ok(wynik.duch.ile > 0 && wynik.duch.duch > 0 && wynik.duch.zmiana === 0 && wynik.duch.zgas === 0, 'najechanie na miejsce pokazuje podgląd części, model się nie zmienia, zjechanie go chowa: ' + JSON.stringify(wynik.duch));
  ok(/Popchnij/.test(wynik.popchnij.napis) && wynik.popchnij.ruszyla, 'w Jedź łazik bez silnika ma guzik „Popchnij” i po nim rusza: ' + JSON.stringify(wynik.popchnij));
  ok(wynik.tory.length === 5 && wynik.tory.every(Boolean) && wynik.torPoKliknieciu === 'garby', 'guziki wyboru toru dają się kliknąć i zmieniają tor: ' + JSON.stringify(wynik.tory) + ' ' + wynik.torPoKliknieciu);
  ok(wynik.bateria.silnik >= 1 && wynik.bateria.bateria && wynik.bateria.start && wynik.bateria.napedy >= 1 && wynik.bateria.przelacznik === 'none' && wynik.bateria.bezStart && /baterii/.test(wynik.bateria.tip) && wynik.bateria.bezNapedow === 0 && wynik.bateria.wraca, 'auto na baterię rusza, bez pojemnika silnik stoi (Start wyszarzony z podpowiedzią), przełącznika „Silnik” nie ma: ' + JSON.stringify(wynik.bateria));
  ok(wynik.gaz.g0 === 10 && wynik.gaz.guziki === 0 && wynik.gaz.v2 > wynik.gaz.v1 * 1.5, 'silniki kręcą się stałą, wolną prędkością, w Jedź nie ma wyboru prędkości: ' + JSON.stringify(wynik.gaz));
  ok(wynik.claudeModel.formJest === false || (wynik.claudeModel.gotowe && wynik.claudeModel.mini && wynik.claudeModel.miesci), 'model od Claude\'a: miniatura modelu, nazwa i guziki w ramce: ' + JSON.stringify(wynik.claudeModel));
  ok(!wynik.czekanie.formJest || (wynik.czekanie.widac && wynik.czekanie.kroki >= 3 && wynik.czekanie.gotowe && wynik.czekanie.schowane && wynik.czekanie.ikona && wynik.czekanie.mini && wynik.czekanie.szuflada), 'czekanie na część od Claude\'a: zębatka, kroki, potem gotowa część z ikoną: ' + JSON.stringify(wynik.czekanie));
  ok(wynik.pasekKoniec <= 8, 'na końcu dolnego paska nie ma pustego miejsca: ' + wynik.pasekKoniec + ' px');
  ok(wynik.losujZGalerii.przed && !wynik.losujZGalerii.po && wynik.losujZGalerii.n > 0, '„Losuj maszynę” z galerii otwartej nad modelem zamyka galerię i pokazuje maszynę: ' + JSON.stringify(wynik.losujZGalerii));
  ok(wynik.predkosc && wynik.predkosc.g0 === 10 && wynik.predkosc.max === 100 && wynik.predkosc.min === 2 && wynik.predkosc.szybkoWyl && wynik.predkosc.wolnoWyl && wynik.predkosc.vSzybko > wynik.predkosc.vWolno * 3 && wynik.predkosc.jedz && wynik.predkosc.buduj && !wynik.predkosc.druk, 'guziki wolniej / szybciej zmieniają prędkość od 2 do 100%, są w Buduj i Jedź, nie w druku: ' + JSON.stringify(wynik.predkosc));
  ok(wynik.dorabia.formJest === false || (wynik.dorabia.kroki >= 3 && wynik.dorabia.wynik && wynik.dorabia.wModelu && wynik.dorabia.naPolce && /Dorobiona zębatka/.test(wynik.dorabia.stan)), 'pojazd od Claude\'a z dorobioną częścią: kroki czekania, część w modelu i na półce: ' + JSON.stringify(wynik.dorabia));
  ok(wynik.tyl && wynik.tyl.widac && wynik.tyl.wl === true && wynik.tyl.wyl === false && wynik.tyl.wcis === 'true' && Math.abs(wynik.tyl.przod) > 20 && Math.sign(wynik.tyl.tyl) === -Math.sign(wynik.tyl.przod), 'Jedź: „Do tyłu” zawraca jadącą maszynę: ' + JSON.stringify(wynik.tyl));
  ok(wynik.gwiazdki && wynik.gwiazdki.gwiazdki >= 1 && wynik.gwiazdki.gw === wynik.gwiazdki.gwiazdki && wynik.gwiazdki.widac && wynik.gwiazdki.rekord >= 750 && / m$/.test(wynik.gwiazdki.droga) && !wynik.gwiazdki.poBuduj && !wynik.gwiazdki.rada, 'Jedź: auto na płaskim dostaje gwiazdkę za 30 cm, rekord zostaje, w Buduj karty wyniku nie ma: ' + JSON.stringify(wynik.gwiazdki));
  ok(wynik.bazy && wynik.bazy.kafle >= 8 && wynik.bazy.bateria && wynik.bazy.silnik && wynik.bazy.korbaKafle >= 15 && !wynik.bazy.korbaSilnik, 'zakładki baz: na baterię losuje maszynę z silnikiem i pojemnikiem, na korbę — bez silnika: ' + JSON.stringify(wynik.bazy));
  ok(wynik.odZera && !wynik.odZera.galeria && wynik.odZera.polka && wynik.odZera.czesc === 1 && wynik.odZera.maszynyWraca, '„Zacznij od zera” chowa galerię i pokazuje półkę, a „Maszyny” wraca do galerii: ' + JSON.stringify(wynik.odZera));
  ok(wynik.losPasek && wynik.losPasek.buduj && wynik.losPasek.jedz && !wynik.losPasek.druk && wynik.losPasek.nowa && wynik.losPasek.jedzie && wynik.losPasek.zamow, 'kostka obok „Maszyny” losuje w Buduj i w Jedź, „Zamów część” jest na półce: ' + JSON.stringify(wynik.losPasek));
  ok(!wynik.galeria.przewija && wynik.galeria.losuj === 3 && wynik.galeria.duze === 3 && new Set(wynik.galeria.pasek).size === 1, 'galeria mieści się bez przewijania, „Losuj” w każdej z trzech grup: ' + JSON.stringify(wynik.galeria));
  ok(wynik.adres === 'klocki://app/index.html', 'okno działa pod adresem klocki://');
  ok(!wynik.watekPadl && wynik.pelne >= 4, 'wątek brył policzył bryły (WebAssembly pod CSP): ' + wynik.pelne);
  ok(wynik.obrot === -30 && wynik.mech.zazebienia === 1, 'mechanizm: ćwierć obrotu korby = −30° drugiej osi (' + wynik.obrot + ')');
  ok(wynik.druk.gotowe && wynik.druk.plyt >= 1 && wynik.druk.sztuk >= 5 && !wynik.druk.bledy.length, 'do druku: części na płycie ' + JSON.stringify(wynik.druk));
  ok(wynik.czcionki.includes('Geist:loaded') && wynik.czcionki.includes('Geist Mono:loaded'), 'fonty Geist wczytane: ' + wynik.czcionki);
  ok(wynik.claude.dostepny && !wynik.claude.klucz && wynik.pytanieBezKlucza.error === 'klucz' && wynik.wlasne === 0, 'Claude: dostępny, bez klucza nie wysyła zapytań: ' + JSON.stringify(wynik.claude));
  ok(!wynik.bledy.length, 'bez błędów w oknie: ' + wynik.bledy);
  console.log(zle.length ? 'Nie przeszło:\n  ' + zle.join('\n  ') : 'W porządku: program działa (bryły ' + wynik.pelne + ', płyt ' + wynik.druk.plyt + ').');
  koniec(zle.length ? 1 : 0);
} catch (e) { console.log('Nie przeszło: ' + e.message); koniec(1); }

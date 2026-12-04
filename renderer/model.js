// Model: lista elementów. Każdy element (poza pierwszym) jest przypięty swoim zaczepem do zaczepu rodzica, więc jego
// położenie zawsze wynika z rodzica — w pliku nie ma liczb bezwzględnych. Kołki i osie są zwykłymi elementami.
// Program ostrzega (ostrzezenia), ale niczego nie blokuje.
import * as K from './katalog.js';
import { JEDN, razy, przesun, obrot, zWektoraNaWektor, punkt, kierunek, odwroc, OSIE } from './macierze.js';

export const FORMAT = 'klocki', WERSJA = 4;
const M = 20;

// łączniki LEGO (kupione albo drukowane) opisuje program, a nie przepis z katalogu
const DL_OSI = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 32];
const LACZNIKI = {
  os: { id: 'os', nazwa: 'Oś', lacznik: true, pochodzenie: 'lego', parametry: [{ id: 'dlugosc', nazwa: 'Długość', typ: 'moduly', min: 2, max: 32, wartosci: DL_OSI, domyslnie: 4 }, { id: 'wysun', nazwa: 'Wysunięcie', typ: 'pol', min: -12, max: 12, domyslnie: 0 }],
    ikona: [['path', { d: 'M4 14h20' }], ['path', { d: 'M4 11v6M24 11v6' }]] },
  'kolek-tarcie': { id: 'kolek-tarcie', nazwa: 'Kołek z tarciem', lacznik: true, parametry: [] },
  'kolek-bez-tarcia': { id: 'kolek-bez-tarcia', nazwa: 'Kołek bez tarcia', lacznik: true, parametry: [] },
  // Pasy (wersja 4): nie są elementami, tylko połączeniami w model.pasy — na półce wyglądają jak części.
  lancuch: { id: 'lancuch', nazwa: 'Łańcuch', lacznik: true, pas: 'lancuch', pochodzenie: 'lego', parametry: [], ikona: [['circle', { cx: 8, cy: 14, r: 4.5 }], ['circle', { cx: 21, cy: 14, r: 3 }], ['path', { d: 'M8 9.5L21 11M8 18.5L21 17' }]] },
  gumka: { id: 'gumka', nazwa: 'Gumka', lacznik: true, pas: 'gumka', pochodzenie: 'lego', parametry: [], ikona: [['circle', { cx: 8, cy: 14, r: 4 }], ['circle', { cx: 20, cy: 14, r: 4 }], ['path', { d: 'M8 10h12M8 18h12' }]] },
  lina: { id: 'lina', nazwa: 'Lina z hakiem', lacznik: true, pas: 'lina', pochodzenie: 'lego', parametry: [], ikona: [['rect', { x: 7, y: 3, width: 14, height: 6, rx: 2 }], ['path', { d: 'M14 9v11' }], ['path', { d: 'M14 20a3 3 0 1 1-3 3' }]] },
};
// miejsce na osi: k to odległość od środka osi w połówkach modułu
const pozOsi = (k, poza) => ({ id: 'poz:' + k, grupa: 'poz', typ: 'os', rola: 'gniazdo', p: [0, k * M / 2, 0], n: [0, 1, 0], przelotowy: false, dlugosc: 0, poza: !!poza, k });
function zaczepyLacznika(typ, par) {
  if (typ === 'os') { const o = []; for (let k = -par.dlugosc; k <= par.dlugosc; k++) o.push(pozOsi(k)); return o; }
  return [{ id: 'srodek', grupa: 'srodek', typ: 'kolek', rola: 'podstawa', p: [0, 0, 0], n: [0, 0, 1], przelotowy: false, dlugosc: 0, poza: false }];
}
// Styk zaczepu: punkt i kierunek, którym zaczep dotyka sąsiada. Otwór przelotowy ma dwa styki (strona 1 i −1) na swoich
// końcach, na płaszczyznach rastra; zwykły zaczep ma jeden.
function styk(z, strona) {
  if (!z.przelotowy) return { p: z.p, n: z.n };
  const s = strona === -1 ? -1 : 1, d = z.dlugosc / 2 + 1;
  return { p: z.p.map((v, i) => v + s * z.n[i] * d), n: z.n.map(v => s * v) };
}
// Próg nachodzenia w jednostkach (1,5 = 0,6 mm). Losowanie maszyn sprawdza ściślej (model.scisle): 0,3.
let PROG = 1.5;
// czy dwie proste bryły (pudełka w świecie; walec ma opis koła) wchodzą w siebie na więcej niż próg
function nachodza(p, q) {
  if (![0, 1, 2].every(k => Math.min(p.max[k], q.max[k]) - Math.max(p.min[k], q.min[k]) > PROG)) return false;
  // dwa prostopadłościany obrócone dowolnie (belki w dźwigniach): dokładny test osi rozdzielających
  if (p.obb && q.obb && !obbNachodza(p.obb, q.obb)) return false;
  for (const [w, b] of [[p, q], [q, p]]) {
    if (!w.walec) continue;
    const { a, c, r } = w.walec; let d2 = 0;   // odległość środka koła od prostokąta w płaszczyźnie prostopadłej do osi
    if (b.obb) {   // obrócony prostopadłościan: najbliższy mu punkt do środka koła
      // …do osi walca: sprawdzamy kilka punktów wzdłuż niej (długi walec dotyka belki nie tylko środkiem)
      const o = b.obb; d2 = Infinity;
      for (let n = 0; n <= 6; n++) {
        const cs = c.slice(); cs[a] = w.min[a] + (w.max[a] - w.min[a]) * n / 6;
        const v = [cs[0] - o.c[0], cs[1] - o.c[1], cs[2] - o.c[2]], q = o.c.slice();
        for (let i = 0; i < 3; i++) { const t = Math.max(-o.h[i], Math.min(o.h[i], v[0] * o.u[i][0] + v[1] * o.u[i][1] + v[2] * o.u[i][2])); for (let k = 0; k < 3; k++) q[k] += t * o.u[i][k]; }
        if (Math.abs(q[a] - cs[a]) > 1) continue;   // najbliższy punkt belki leży na innej wysokości walca
        let d = 0; for (let k = 0; k < 3; k++) if (k !== a) d += (q[k] - cs[k]) ** 2; d2 = Math.min(d2, d);
      }
    } else
    for (let k = 0; k < 3; k++) if (k !== a) { const d = Math.max(b.min[k] - c[k], 0, c[k] - b.max[k]); d2 += d * d; }
    if (Math.sqrt(d2) > r - PROG) return false;
  }
  return true;
}
// czy dwa obrócone prostopadłościany { c: środek, u: trzy osie, h: połowy wymiarów } wchodzą w siebie na więcej niż 1,5
function obbNachodza(A, B) {
  const d = [B.c[0] - A.c[0], B.c[1] - A.c[1], B.c[2] - A.c[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], krz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const osie = [...A.u, ...B.u]; for (const a of A.u) for (const b of B.u) { const k = krz(a, b), l = Math.hypot(...k); if (l > 1e-6) osie.push(k.map(v => v / l)); }
  for (const L of osie) {
    const rA = A.h[0] * Math.abs(dot(A.u[0], L)) + A.h[1] * Math.abs(dot(A.u[1], L)) + A.h[2] * Math.abs(dot(A.u[2], L)), rB = B.h[0] * Math.abs(dot(B.u[0], L)) + B.h[1] * Math.abs(dot(B.u[1], L)) + B.h[2] * Math.abs(dot(B.u[2], L));
    if (rA + rB - Math.abs(dot(d, L)) <= PROG) return false;
  }
  return true;
}
const blisko = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.5;

export class Model {
  constructor(kat) { this.kat = kat; this.elementy = []; this.spiecia = []; this.pasy = []; this.naped = null; this.nast = 1; this._uklad = null; }

  // łączniki programu mają pierwszeństwo przed katalogiem (część z półki nie może ich przesłonić)
  czesc(el) { const t = el && el.typ; return typeof t !== 'string' ? null : Object.hasOwn(LACZNIKI, t) ? LACZNIKI[t] : Object.hasOwn(this.kat.czesci, t) ? this.kat.czesci[t] : null; }
  parametry(el) { const c = this.czesc(el), o = {}; for (const p of c.parametry) o[p.id] = K.popraw(p, el.parametry[p.id]); return o; }
  // Przepisu, którego przy tych wymiarach nie da się policzyć, model nie wykłada: część nie ma wtedy bryły ani
  // zaczepów i dostaje ostrzeżenie (zepsuta(el)).
  licz(el, f, pusto) { try { return f(); } catch (e) { (this._zepsute || (this._zepsute = new Set())).add(el.id); return pusto; } }
  zepsuta(el) { this.bryla(el); return !!(this._zepsute && this._zepsute.has(el.id)); }
  zaczepy(el) {
    const c = this.czesc(el);
    return c.lacznik ? zaczepyLacznika(el.typ, this.parametry(el)) : this.licz(el, () => K.zaczepy(this.kat, c, this.parametry(el)), []);
  }
  zaczep(el, id) {
    const c = this.czesc(el);
    if (c.lacznik) {
      const k = /^poz:(-?\d+)$/.exec(id);
      if (el.typ === 'os') return k ? pozOsi(+k[1], Math.abs(+k[1]) > this.parametry(el).dlugosc) : null;
      return id === 'srodek' ? zaczepyLacznika(el.typ, {})[0] : null;
    }
    return this.licz(el, () => K.zaczep(this.kat, c, this.parametry(el), id), null);
  }
  mocowanie(el) { const c = this.czesc(el); return c.lacznik ? [el.typ === 'os' ? 'poz:' + this.wysun(el) : 'srodek'] : this.licz(el, () => K.mocowanie(this.kat, c, this.parametry(el)), []); }
  // części dodawane parami razem z osią (koła)
  parami(typ) { const c = this.kat.czesci[typ]; return !!(c && c.parami && !Object.hasOwn(LACZNIKI, typ)); }
  // którym miejscem oś siedzi w środku otworu (w połówkach modułu od swojego środka)
  wysun(os) { return os.typ === 'os' ? Math.round(+this.parametry(os).wysun) || 0 : 0; }
  // część na jednym kołku bez tarcia obraca się; inaczej trzymają ją dwa kołki
  luzny(e) {
    if (e.luz !== undefined) return !!e.luz;
    if (this.czesc(e).kolek === 'kolek-bez-tarcia' || this.naOsiLuzno(e)) return true;
    // belka, której nikt nie ustawił: obraca się, gdy trzyma ją tylko jeden kołek (wynika to z tego, w co trafia)
    if (!this.czesc(e).kolkiWszedzie) return false;
    const k = this.elementy.filter(x => x.nalezy === e.id && x.typ !== 'os' && this.czesc(x).lacznik);
    return k.length === 1 && k[0].typ === 'kolek-bez-tarcia';
  }
  // proste bryły części; pamiętane dla danych wymiarów (ruch mechanizmu pyta o nie w każdej klatce)
  bryla(el) {
    const c = this.czesc(el); if (c.lacznik) return [];
    const pam = this._bryly || (this._bryly = new Map()), k = el.typ + '|' + JSON.stringify(this.parametry(el)), w = pam.get(k);
    if (w && w.c === c) return w.b;
    const b = this.licz(el, () => K.bryla(this.kat, c, this.parametry(el)), null); if (!b) return [];
    if (pam.size > 400) pam.clear(); pam.set(k, { c, b }); return b;
  }
  // ile modułów osi zajmuje część nasadzona na oś (koło: swoją szerokość); 0 = tej części nie nasadza się na oś
  naOsi(typ, par) { const c = this.kat.czesci[typ]; if (!c || c.naOsi === undefined || Object.hasOwn(LACZNIKI, typ)) return 0; try { const v = K.wartosc(this.kat, c, par || K.domyslne(c), c.naOsi); return v > 0 && v < 0.75 ? 0.5 : Math.min(8, Math.max(1, Math.round(v) || 1)); } catch (e) { return 1; } }   // 0,5: część grubości pół modułu (półtulejka)
  // pudełko elementu w świecie (elementy stoją pod kątami prostymi, więc pudełko jest dokładne dla prostopadłościanów)
  pudlo(el, prymitywy = this.bryla(el)) {
    const b = K.pudelko(prymitywy), m = this.uklad().get(el.id).m, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    if (b.min[0] === Infinity) return null;
    for (let k = 0; k < 8; k++) { const q = punkt(m, [k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]]); for (let i = 0; i < 3; i++) { if (q[i] < min[i]) min[i] = q[i]; if (q[i] > max[i]) max[i] = q[i]; } }
    return { min, max };
  }
  // pudełka poszczególnych prostych brył elementu w świecie (dokładniejsze niż jedno pudełko całości)
  pudla(el) { return this.bryla(el).filter(b => b.rola !== 'otwor').map(b => this.pudlo(el, [b])).filter(Boolean); }
  el(id) { return this.elementy.find(e => e.id === id) || null; }
  dzieci(id) { return this.elementy.filter(e => e.rodzic === id); }
  zmiana() { this._uklad = null; this._uwagi = null; this._zepsute = null; this.zmian = (this.zmian || 0) + 1; }   // zmian: licznik (klucze pamięci podręcznej w oknie)

  /* ---------- położenia ---------- */
  // id → { m: macierz w świecie (jednostki LDraw), ostrzezenia: [] }
  uklad() {
    if (this._uklad) return this._uklad;
    const u = new Map(), wSwiecie = (id, stos = new Set()) => {
      if (u.has(id)) return u.get(id);
      const e = this.el(id), o = { m: JEDN, ostrzezenia: [] }; u.set(id, o);
      const r = e.rodzic != null && this.el(e.rodzic);
      if (!r || e.rodzic === id || stos.has(e.rodzic)) { if (e.rodzic != null) o.ostrzezenia.push('Ten element stracił miejsce, do którego był przypięty.'); return o; }
      stos.add(id);
      const rm = wSwiecie(r.id, stos).m, z = this.zlacze(e);
      if (!z) { o.m = rm; o.ostrzezenia.push('Ten element stracił miejsce, do którego był przypięty.'); return o; }
      o.ostrzezenia.push(...z.ostrzezenia);
      // kąt działa tylko w złączu obrotowym (i na osi), przesunięcie tylko w suwaku — plik nie ustawi nimi części sztywnej
      const kat = z.swoboda === 'obrot' || z.luzna ? e.kat || 0 : 0, suw = z.swoboda === 'przesuw' ? e.suw || 0 : 0;
      o.m = razy(rm, z.A, przesun(...z.n.map(v => v * suw)), obrot(z.n, z.kat0 + kat - (z.luzna ? r.kat || 0 : 0)), z.B);
      return o;
    };
    for (const e of this.elementy) wSwiecie(e.id);
    // pozostałe zaczepy mocowania (np. drugi kołek) muszą trafić w otwór rodzica
    for (const e of this.elementy) {
      const r = e.rodzic != null && this.el(e.rodzic), mc = this.mocowanie(e); if (!r || mc.length < 2 || this.czesc(r).lacznik || this.czesc(e).lacznik || this.luzny(e)) continue;
      const wolne = this.styki(r, u).map(x => x.p);
      for (const id of mc.slice(1)) {
        const z = this.zaczep(e, id); if (!z) continue;
        const q = punkt(u.get(e.id).m, styk(z, -1).p);
        if (!wolne.some(w => blisko(w, q))) { u.get(e.id).ostrzezenia.push('Drugi kołek nie trafia w otwór.'); break; }
      }
    }
    for (const e of this.elementy) if (!this.czesc(e).lacznik && this.zepsuta(e)) u.get(e.id).ostrzezenia.push('Tej części nie da się policzyć przy tych wymiarach — zmień je.');
    // ostrzeżenie łącznika (osi, kołka) widać na części, którą się wybiera
    for (const e of this.elementy) {
      const r = e.rodzic != null && this.el(e.rodzic), o = u.get(e.id).ostrzezenia;
      if (r && this.czesc(r).lacznik) for (const t of u.get(r.id).ostrzezenia) if (!o.includes(t)) o.push(t);
      if (e.nalezy != null && this.el(e.nalezy)) { const w = u.get(e.nalezy).ostrzezenia; for (const t of o) if (!w.includes(t)) w.push(t); }
    }
    this._uklad = u; return u;
  }
  // Złącze elementu z rodzicem: położenie = rodzic · A · przesunięcie(n·suw) · obrót(n, kat0 + kat) · B.
  // Z tych samych stałych korzysta mechanika, żeby szybko liczyć ruch.
  zlacze(e) {
    const r = e.rodzic != null && this.el(e.rodzic); if (!r) return null;
    const pz = this.zaczep(r, e.zaczepRodzica), cz = e.typ === 'os' ? pozOsi(this.wysun(e)) : this.zaczep(e, e.zaczep);
    if (!pz || !cz) return null;
    const ostrzezenia = [];
    if (pz.poza) ostrzezenia.push(r.typ === 'os' ? 'Oś jest za krótka — ta część już się na niej nie mieści.' : 'Miejsca, do którego przypięto ten element, już nie ma — zmieniły się wymiary rodzica.');
    const pr = K.para(this.kat, cz.typ, pz.typ), wsp = pr && pr.ustawienie === 'wspolosiowo';
    if (!pr) ostrzezenia.push('Te dwa otwory do siebie nie pasują.');
    // naprzeciw: styk do styku (kołkiem); współosiowo: oś w otworze albo część na osi. Kołek w otworze przelotowym siedzi
    // w jego końcu. lustro: część nasadzona na oś drugą stroną (np. lewe koło — felgą na zewnątrz).
    const P = !wsp || (cz.typ === 'kolek' && e.strona) ? styk(pz, e.strona) : pz, C = wsp ? cz : styk(cz, -1);
    const cel = wsp && !e.lustro ? P.n : P.n.map(v => -v);
    // swoboda złącza: 'obrot', 'przesuw' albo 'sztywno'
    let swoboda = 'sztywno';
    if (this.czesc(e).lacznik && e.typ !== 'os') swoboda = 'sztywno';
    else if (wsp && pr) swoboda = pr.swoboda === 'obrot' || pr.swoboda === 'przesuw' ? pr.swoboda : e.typ === 'os' && pz.obrotowy ? 'obrot' : 'sztywno';   // oś w wyjściu silnika się kręci
    else if (pr && cz.typ === 'okragly' && this.luzny(e)) swoboda = 'obrot';
    // Część z okrągłym otworem na osi nie kręci się razem z osią (luzna). Zwykle obraca się swobodnie; gdy trzyma ją
    // coś jeszcze (druga oś — np. druga ściana konstrukcji), zaznacza się ją „na sztywno” (luz: false) i wtedy stoi
    // nieruchomo względem tego, w czym siedzi oś.
    // Silnik nasadzony wyjściem na koniec osi napędza ją: jego korpus stoi (jak druga ściana), a oś się w nim kręci.
    const naSilniku = r.typ === 'os' && !!this.czesc(e).silnik;
    const luzna = naSilniku || (r.typ === 'os' && swoboda === 'obrot');
    if (naSilniku || (luzna && e.luz === false)) swoboda = 'sztywno';
    return { A: przesun(...P.p), n: P.n, B: razy(zWektoraNaWektor(C.n, cel), przesun(...C.p.map(v => -v))), kat0: (e.obrot || 0) * 90, luzna, swoboda, skok: pz.dlugosc || 0, ostrzezenia };
  }
  // zaczep w świecie: punkt i kierunek (dla otworu przelotowego ze stroną — jego koniec)
  wSwiecie(el, z, strona) { const m = this.uklad().get(el.id).m, s = strona ? styk(z, strona) : z; return { p: punkt(m, s.p), n: kierunek(m, s.n) }; }
  // styki gniazd elementu w świecie: [{ z, strona, p, n }] — tu mogą wejść kołki
  styki(el, u = this.uklad()) {
    const m = u.get(el.id).m, out = [];
    for (const z of this.zaczepy(el)) {
      if (z.rola !== 'gniazdo' || z.typ !== 'okragly' || z.poza) continue;
      for (const s of z.przelotowy ? [1, -1] : [0]) { const k = styk(z, s); out.push({ z, strona: s, p: punkt(m, k.p), n: kierunek(m, k.n) }); }
    }
    return out;
  }

  /* ---------- uwagi: kolizje i rozmiar stołu ---------- */
  // id → [napisy]. Program tylko ostrzega: część wchodzi w inną albo nie zmieści się na stole drukarki.
  // Kolizje liczymy z pudełek prostych brył (walce i kule trochę zmniejszone, żeby nie ostrzegać na wyrost);
  // części, które się stykają (rodzic z dzieckiem) i zazębione zębatki, nie są kolizją.
  uwagi() {
    if (this._uwagi) return this._uwagi;
    const scisle = !!this.scisle; PROG = scisle ? 0.3 : 1.5;
    const out = new Map(), dodaj = (id, t) => { if (!out.has(id)) out.set(id, []); if (!out.get(id).includes(t)) out.get(id).push(t); };
    const cz = this.elementy.filter(e => !this.czesc(e).lacznik), pudla = new Map();
    // Wydajność (4.12.2026): pudełka części, która od ostatniego sprawdzenia się nie ruszyła (ta sama bryła, to samo
    // położenie), bierzemy z pamięci — przy kręceniu ruszają się zwykle tylko koła, zębatki i dźwignie.
    const pam = this._pudlaPam || new Map(), pam2 = new Map(); const ruszone = new Set();   // części, których pudełka policzone od nowa
    for (const e of cz) {
      const pr0 = this.bryla(e), me = this.uklad().get(e.id).m, st = pam.get(e.id);
      if (st && st.pr0 === pr0 && st.scisle === scisle && st.m.every((v, i) => v === me[i])) { pudla.set(e.id, st.boxy); pam2.set(e.id, st); if (st.zaDuza) dodaj(e.id, 'Ta część nie zmieści się na stole drukarki (256 × 256 mm).'); continue; }
      ruszone.add(e.id);
      const pr = pr0.filter(b => b.rola !== 'otwor');
      pudla.set(e.id, pr.map(b => {
        const box = this.pudlo(e, [b.ksztalt === 'kula' && !scisle ? { ...b, r: b.r * 0.75 } : b]); if (!box) return null;
        if (b.ksztalt === 'kula') box.kula = true;
        if (b.ksztalt === 'prostopadloscian') { const mb = razy(me, b.macierz), u = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => kierunek(mb, v)); box.obb = { c: punkt(mb, [0, 0, 0]), u, h: b.rozmiar.map(v => v / 2) }; }
        if (b.ksztalt === 'walec') {   // walec wzdłuż osi świata liczymy dokładnie (koło w przekroju), inny — jak zmniejszone pudełko
          const os = kierunek(me, kierunek(b.macierz, OSIE[b.os])), a = os.findIndex(v => Math.abs(v) > 0.99);
          if (a >= 0) box.walec = { a, c: box.min.map((v, i) => (v + box.max[i]) / 2), r: Math.max(b.r, b.r2 || 0) };
          else { const c = box.min.map((v, i) => (v + box.max[i]) / 2); for (let i = 0; i < 3 && !scisle; i++) { box.min[i] = c[i] + (box.min[i] - c[i]) * 0.8; box.max[i] = c[i] + (box.max[i] - c[i]) * 0.8; } }
        }
        return box;
      }).filter(Boolean));
      const c = this.czesc(e);
      if (c.pochodzenie !== 'lego') {   // rozmiar w pozycji do druku: „góra druku” to wysokość, reszta to podstawa
        const b = K.pudelko(pr), g = K.goraDruku(c), os = [0, 1, 2].reduce((a, i) => (Math.abs(g[i]) > Math.abs(g[a]) ? i : a), 0), w = [0, 1, 2].map(i => (b.max[i] - b.min[i]) * 0.4);
        const podstawa = [0, 1, 2].filter(i => i !== os).map(i => w[i]);
        if (Math.max(...podstawa) > 244 || w[os] > 256) dodaj(e.id, 'Ta część nie zmieści się na stole drukarki (256 × 256 mm).');
      }
      pam2.set(e.id, { pr0, scisle, m: Array.from(me), boxy: pudla.get(e.id), zaDuza: (out.get(e.id) || []).length > 0 });
    }
    this._pudlaPam = pam2;
    // części spięte kołkiem w różnych warstwach (środki otworów przesunięte wzdłuż kołka) stykają się tylko ścianą przy
    // kołku — tej pary pudełkami nie sprawdzamy (w obróconym zespole pudełka są za grube); w tej samej warstwie spięte
    // części naprawdę by się przebijały, więc ta para zostaje sprawdzona (recenzja 4.12.2026)
    const cale = new Map(); for (const [id, l] of pudla) if (l.length) cale.set(id, { min: [0, 1, 2].map(k => Math.min(...l.map(p => p.min[k]))), max: [0, 1, 2].map(k => Math.max(...l.map(p => p.max[k]))) });
    const spiete = new Set(), pamS = this._spietePam || new Map(), pamS2 = new Map(), U = this.uklad(), rowne = (x, y) => x.every((v, i) => v === y[i]);
    for (const s of this.spiecia) {
      const a = this.el(s.a), b = this.el(s.b); if (!a || !b) continue;
      // (wydajność, 4.12.2026) wynik dla pary, która się nie ruszyła, bierzemy z pamięci
      const k = s.a + '|' + s.za + '|' + s.b + '|' + s.zb, ma = U.get(a.id).m, mb = U.get(b.id).m, st = pamS.get(k);
      let tak;
      const ba = a.typ + JSON.stringify(this.parametry(a)), bb = b.typ + JSON.stringify(this.parametry(b)), pa = this.czesc(a), pb = this.czesc(b);   // ten sam przepis i parametry = te same otwory
      if (st && st.ba === ba && st.bb === bb && st.pa === pa && st.pb === pb && rowne(st.ma, ma) && rowne(st.mb, mb)) tak = st.tak;
      else {
        const za = this.zaczep(a, s.za), zb = this.zaczep(b, s.zb); if (!za || !zb) continue;
        const A = this.wSwiecie(a, za), B = this.wSwiecie(b, zb), d = [0, 1, 2].map(i => B.p[i] - A.p[i]);
        tak = Math.abs(d[0] * A.n[0] + d[1] * A.n[1] + d[2] * A.n[2]) >= 8;
      }
      pamS2.set(k, { ba, bb, pa, pb, ma: Array.from(ma), mb: Array.from(mb), tak });
      if (tak) spiete.add(s.a + ':' + s.b).add(s.b + ':' + s.a);
    }
    this._spietePam = pamS2;
    // jedna para części: ostrzeżenia przez dodaj(id, napis) — tu zbierane dla pamięci par
    const para = (a, b, dodaj) => {
      // część przypięta do drugiej styka się z nią ścianą — pudełka są na to za grube; tę parę sprawdzają bryły
      // (renderer/dokladnie.js przy dodawaniu, przegląd kolizji dla gotowych maszyn i biblioteki)
      if (a.rodzic === b.id || b.rodzic === a.id || spiete.has(a.id + ':' + b.id)) return;
      if (this.czesc(a).zebatka !== undefined && this.czesc(b).zebatka !== undefined) {
        // zębatki czołowe w jednej płaszczyźnie bliżej niż rozstaw zazębienia wchodzą w siebie (dalej to mechanika liczy zazębienie)
        // (także dwie zębatki w tym samym miejscu na jednej osi)
        const kolo = e => { const c = this.czesc(e), me = this.uklad().get(e.id).m, pl = c.osZebow === 'z'; let z = 0; try { z = K.wartosc(this.kat, c, this.parametry(e), c.zebatka); } catch (err) {}
          return { z, c: punkt(me, Array.isArray(c.srodekZebow) ? c.srodekZebow : [0, 0, 0]), n: kierunek(me, pl ? [0, 0, 1] : [0, 1, 0]), czol: !c.zazebienie || ['czolowa', 'podwojna'].includes(c.zazebienie) }; };
        const A = kolo(a), B = kolo(b), rown = Math.abs(A.n[0] * B.n[0] + A.n[1] * B.n[1] + A.n[2] * B.n[2]) > 0.999;
        if (rown && A.czol && B.czol && A.z > 0 && B.z > 0) {
          const d = [0, 1, 2].map(i => B.c[i] - A.c[i]), wz = d[0] * A.n[0] + d[1] * A.n[1] + d[2] * A.n[2], odl = Math.hypot(...d.map((v, i) => v - wz * A.n[i]));
          if (Math.abs(wz) <= 10 && odl < (A.z + B.z) * 1.25 - 1.5 && (odl > 1 || Math.abs(wz) < 9)) { dodaj(a.id, 'Ta zębatka wchodzi w drugą — stoją za blisko, żeby się zazębić.'); dodaj(b.id, 'Ta zębatka wchodzi w drugą — stoją za blisko, żeby się zazębić.'); }
          return;
        }
        // osie pod kątem prostym (stożkowe, koronowa z czołową, ślimak) zazębia mechanika; pozostałe pary (np. dwie koronowe
        // obok siebie) sprawdzamy pudełkami jak zwykłe części (zgłoszenie 3.12.2026: dwie koronowe wchodziły w siebie)
        if (!rown) return;
      }
      // para rodzic–dziecko styka się ścianą: tu wymagamy wyraźnego wejścia (jak w zwykłym trybie), nie dotyku
      const rd = a.rodzic === b.id || b.rodzic === a.id, P0 = PROG; if (rd) PROG = Math.max(PROG, 1.5);
      // (kule pomijamy: pudełko kuli sięga daleko poza nią, a kopuła stoi na tym, do czego jest przypięta)
      // szybkie odrzucenie (wydajność, 4.12.2026): części, których pudełka całe są daleko od siebie, nie wchodzą w siebie
      // (każda prosta bryła leży w pudełku całej części, a nachodza i tak zaczyna od tego samego sprawdzenia)
      const ca = cale.get(a.id), cb = cale.get(b.id);
      if (!ca || !cb || ![0, 1, 2].every(k => Math.min(ca.max[k], cb.max[k]) - Math.max(ca.min[k], cb.min[k]) > PROG)) { PROG = P0; return; }
      const wchodzi = pudla.get(a.id).some(p => pudla.get(b.id).some(q => !(rd && (p.kula || q.kula)) && nachodza(p, q))); PROG = P0;
      if (wchodzi) { dodaj(a.id, 'Ta część wchodzi w inną.'); dodaj(b.id, 'Ta część wchodzi w inną.'); }
    };
    // Wydajność (4.12.2026): wynik pary, w której żadna część się nie ruszyła (te same pudełka, zob. wyżej), ten sam
    // stan spięcia i rodzic — z pamięci; przy uginaniu zawieszenia liczymy tylko pary z ruszonymi częściami.
    const paryPam = this._paryPam && this._paryScisle === scisle ? this._paryPam : new Map(), pary2 = new Map();
    for (let i = 0; i < cz.length; i++) for (let j = i + 1; j < cz.length; j++) {
      const a = cz[i], b = cz[j], kp = a.id + ':' + b.id, sp = spiete.has(kp), st = !ruszone.has(a.id) && !ruszone.has(b.id) && paryPam.get(kp);
      if (st && st.sp === sp && st.ra === a.rodzic && st.rb === b.rodzic) { for (const [id, t] of st.w) dodaj(id, t); pary2.set(kp, st); continue; }
      const w = []; para(a, b, (id, t) => w.push([id, t])); for (const [id, t] of w) dodaj(id, t);
      pary2.set(kp, { sp, ra: a.rodzic, rb: b.rodzic, w });
    }
    this._paryPam = pary2; this._paryScisle = scisle;
    // Oś, która przechodzi przez bryłę części, a nie przez jej otwór: w prawdziwym modelu tak się nie da.
    // Nie liczą się części nasadzone na tę oś ani ta, w której otworze oś siedzi.
    for (const os of this.elementy) {
      if (os.typ !== 'os' || os.rodzic == null || !this.el(os.rodzic)) continue;
      const mo = this.uklad().get(os.id).m, L = this.parametry(os).dlugosc * M / 2, c = punkt(mo, [0, 0, 0]), a = kierunek(mo, [0, 1, 0]);
      const obb = { c, u: [kierunek(mo, [1, 0, 0]), a, kierunek(mo, [0, 0, 1])], h: scisle ? [6, L, 6] : [4, L, 4] }, pMin = [0, 1, 2].map(i => c[i] - Math.abs(a[i]) * L - 6), pMax = [0, 1, 2].map(i => c[i] + Math.abs(a[i]) * L + 6);
      for (const e of cz) {
        if (e.rodzic === os.id || e.id === os.rodzic) continue;
        const trafia = pudla.get(e.id).some(b => [0, 1, 2].every(k => Math.min(b.max[k], pMax[k]) - Math.max(b.min[k], pMin[k]) > 1.5) && obbNachodza(obb, b.obb || { c: b.min.map((v, i) => (v + b.max[i]) / 2), u: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h: b.max.map((v, i) => (v - b.min[i]) / 2 * (b.walec ? 0.8 : 1)) }));
        if (!trafia) continue;
        // zębatka obok równoległej osi: liczy się jej prawdziwy promień (zęby mają skośne pudełka, które sięgają dalej)
        const ce = this.czesc(e);
        if (ce.zebatka !== undefined && !ce.osZebow) {
          const me0 = this.uklad().get(e.id).m, ag = kierunek(me0, [0, 1, 0]);
          if (Math.abs(ag[0] * a[0] + ag[1] * a[1] + ag[2] * a[2]) > 0.99) {
            let zeby = 0; try { zeby = K.wartosc(this.kat, ce, this.parametry(e), ce.zebatka); } catch (err) {}
            const d = punkt(me0, [0, 0, 0]).map((v, i) => v - c[i]), t = d[0] * a[0] + d[1] * a[1] + d[2] * a[2], odl = Math.hypot(d[0] - a[0] * t, d[1] - a[1] * t, d[2] - a[2] * t);
            if (zeby && odl > zeby * 1.25 + 2.5 + 6) continue;
          }
        }
        // oś w otworze tej części (druga ściana, zębatka pośrednia na innej osi itp.) nie jest kolizją
        const me = this.uklad().get(e.id).m, wOtworze = this.zaczepy(e).some(z => { if (z.typ !== 'okragly' && z.typ !== 'krzyzowy') return false; const q = punkt(me, z.p), d = q.map((v, i) => v - c[i]), t = d[0] * a[0] + d[1] * a[1] + d[2] * a[2]; if (!z.przelotowy && Math.abs(Math.abs(t) - L) > 12) return false;   /* przez otwór ślepy oś nie przejdzie — może w nim tylko kończyć się */ return Math.abs(t) <= L + 1 && Math.hypot(d[0] - a[0] * t, d[1] - a[1] * t, d[2] - a[2] * t) < 2; });
        if (!wOtworze) { dodaj(e.id, 'Przez tę część przechodzi oś — tak nie da się tego złożyć.'); dodaj(os.id, 'Ta oś przechodzi przez inną część.'); }
      }
    }
    // Oś i kołek w tym samym otworze (np. część przypięta kołkiem w otwór, przez który przechodzi oś): tak się nie da.
    const kolki = this.elementy.filter(e => (e.typ === 'kolek-tarcie' || e.typ === 'kolek-bez-tarcia') && e.nalezy != null);
    for (const os of this.elementy) {
      if (os.typ !== 'os' || !kolki.length) continue;
      const mo = this.uklad().get(os.id).m, L = this.parametry(os).dlugosc * M / 2, c = punkt(mo, [0, 0, 0]), a = kierunek(mo, [0, 1, 0]);
      for (const k of kolki) {
        const mk = this.uklad().get(k.id).m, ak = kierunek(mk, [0, 0, 1]), q = punkt(mk, [0, 0, 0]);
        if (Math.abs(ak[0] * a[0] + ak[1] * a[1] + ak[2] * a[2]) < 0.99) continue;
        const d = q.map((v, i) => v - c[i]), t = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
        if (Math.abs(t) < L + 8 && Math.hypot(d[0] - a[0] * t, d[1] - a[1] * t, d[2] - a[2] * t) < 3) { dodaj(k.nalezy, 'Kołek tej części siedzi w otworze, przez który przechodzi oś.'); dodaj(os.id, 'Ta oś przechodzi przez kołek innej części.'); }
      }
    }
    // łańcuch albo gumka, które po zmianie w modelu już nie leżą (osie nierównoległe, części za blisko)
    for (const p of this.pasy) if (p.b != null) { const a = this.el(p.a), b = this.el(p.b); if (a && b && !this.pasLezy(a, b)) { const t = p.rodzaj === 'lancuch' ? 'Łańcuch nie leży: koła muszą stać w jednej płaszczyźnie i nie za blisko.' : 'Gumka nie leży: koła muszą stać w jednej płaszczyźnie i nie za blisko.'; dodaj(a.id, t); dodaj(b.id, t); } }
    PROG = 1.5; this._uwagi = out; return out;
  }

  /* ---------- wolne miejsca ---------- */
  // Zajęte styki: „id|zaczep” (coś siedzi w całym otworze albo na zaczepie) i „id|zaczep|strona” (kołek w końcu otworu
  // przelotowego albo koniec zasłonięty inną częścią).
  // bez: elementy, których nie liczymy (przenoszona część z tym, co na niej siedzi — nie zasłania sama sobie miejsc)
  zajete(bez) {
    const s = new Set(), u = this.uklad(), pudla = [];
    for (const e of this.elementy) if (e.rodzic != null && !(bez && bez.has(e.id))) s.add(e.rodzic + '|' + e.zaczepRodzica + (e.strona ? '|' + e.strona : ''));
    for (const e of this.elementy) if (!this.czesc(e).lacznik && !(bez && bez.has(e.id))) for (const b of this.pudla(e)) pudla.push([e.id, b]);
    // osie jako odcinki: otwór, przez który przechodzi oś (także oś siedząca w innej części, np. druga ściana), jest zajęty
    const osie = this.elementy.filter(e => e.typ === 'os' && !(bez && bez.has(e.id))).map(e => { const m = u.get(e.id).m; return { id: e.id, c: [m[12], m[13], m[14]], a: [m[4], m[5], m[6]], pol: this.parametry(e).dlugosc * M / 2 }; });
    const naOsi = (q, bezId) => osie.some(o => { if (o.id === bezId) return false; const d = [0, 1, 2].map(i => q[i] - o.c[i]), t = d[0] * o.a[0] + d[1] * o.a[1] + d[2] * o.a[2]; return Math.abs(t) <= o.pol + 1 && Math.hypot(...d.map((v, i) => v - t * o.a[i])) < 5; });
    for (const e of this.elementy) {
      if (this.czesc(e).lacznik) continue;
      for (const k of this.styki(e, u)) {
        // punkt tuż za stykiem (3 jednostki = 1,2 mm): czy siedzi w bryle innej części
        const q = k.p.map((v, i) => v + 3 * k.n[i]);
        if (pudla.some(([id, b]) => id !== e.id && [0, 1, 2].every(i => q[i] > b.min[i] && q[i] < b.max[i])) || naOsi(q)) s.add(e.id + '|' + k.z.id + (k.strona ? '|' + k.strona : ''));
      }
    }
    return s;
  }
  // połowa otworu przelotowego, w którym siedzi oś, w połówkach modułu (0 = oś nie siedzi w otworze)
  polOtworu(os) { const r = os.rodzic != null && this.el(os.rodzic), pz = r && this.zaczep(r, os.zaczepRodzica); return pz && (pz.przelotowy || pz.typ === 'krzyzowy') ? Math.round((pz.dlugosc + 2) / M) : 0; }
  // wolne miejsca na osi dla części szerokiej na w modułów: środki k (w połówkach modułu od środka osi)
  wolneNaOsi(os, w, bez) {
    const L = this.parametry(os).dlugosc, zajete = [], h = this.polOtworu(os), k0 = this.wysun(os);
    if (h) zajete.push([k0 - h, k0 + h]);
    for (const d of this.dzieci(os.id)) {
      if (bez && bez.has(d.id)) continue;
      const k = /^poz:(-?\d+)$/.exec(d.zaczepRodzica || ''), wd = this.naOsi(d.typ, this.parametry(d)) || 1;
      if (k) zajete.push([+k[1] - wd, +k[1] + wd]);
    }
    const out = [];
    for (let k = Math.ceil(-L + w); k <= Math.floor(L - w); k++) {
      if (zajete.some(([a, b]) => k - w < b && k + w > a)) continue;
      out.push(k);
    }
    return out;
  }
  // miejsca, w które pasuje część danego typu: [{ el, z, strona }]; bez — elementy, których nie bierzemy pod uwagę
  // (przenoszona część z tym, co na niej siedzi); par — parametry części (szerokość na osi)
  miejsca(typ, bez, par, tylkoOsie) {
    const zaj = this.zajete(bez), out = [], c = this.czesc({ typ }); if (!c) return out;
    const wOtwor = typ === 'os' || (this.parami(typ) && !tylkoOsie);   // oś (albo para kół z osią) w otwór przelotowy
    const w = this.naOsi(typ, par), mz = c.lacznik ? null : K.zaczep(this.kat, c, K.domyslne(c), K.mocowanie(this.kat, c, K.domyslne(c))[0]);
    const naKolki = !tylkoOsie && mz && mz.typ === 'okragly' && !!K.para(this.kat, 'okragly', 'okragly');
    for (const e of this.elementy) {
      if (bez && bez.has(e.id)) continue;
      if (e.typ === 'os' && c.silnik && !tylkoOsie) continue;   // silnik wiszący na samej osi kręciłby sobą, nie osią: przypina się go do ramy
      if (e.typ === 'os' && c.silnik) {
        // (stare modele i sprawdziany) silnik na końcu osi, za wszystkim, co już na niej jest; jeden na oś
        if (this.dzieci(e.id).some(d => this.czesc(d).silnik)) continue;
        const h = this.polOtworu(e), k0 = this.wysun(e);
        for (const znak of [1, -1]) {
          let kraniec = h ? znak * (znak > 0 ? k0 + h : k0 - h) : 0;   // jak daleko po tej stronie sięga to, w czym siedzi oś, i części na niej
          for (const d of this.dzieci(e.id)) { if (bez && bez.has(d.id)) continue; const k = /^poz:(-?\d+)$/.exec(d.zaczepRodzica || ''); if (k && Math.sign(+k[1]) === znak) kraniec = Math.max(kraniec, Math.abs(+k[1]) + (this.naOsi(d.typ, this.parametry(d)) || 1)); }
          out.push({ el: e, z: pozOsi(znak * (Math.max(kraniec, 0) + 1)) });
        }
        continue;
      }
      if (e.typ === 'os') { if (w) for (const k of this.wolneNaOsi(e, w, bez)) out.push({ el: e, z: pozOsi(k) }); continue; }
      if (this.czesc(e).lacznik) continue;
      for (const z of this.zaczepy(e)) {
        if (z.rola !== 'gniazdo' || z.poza) continue;
        const kl = e.id + '|' + z.id;
        if (z.typ !== 'okragly') {   // otwór krzyżowy bierze oś na sztywno; prowadnica — suwak
          const pasuje = z.typ === 'krzyzowy' ? typ === 'os' : !tylkoOsie && mz && !!K.para(this.kat, mz.typ, z.typ);
          if (pasuje && !zaj.has(kl) && this.wolnyPrzelot(e, z)) out.push({ el: e, z });
          continue;
        }
        if (z.przelotowy) {
          if (wOtwor && this.wolnyPrzelot(e, z)) out.push({ el: e, z });
          if (naKolki && !zaj.has(kl)) for (const s of [1, -1]) if (!zaj.has(kl + '|' + s)) out.push({ el: e, z, strona: s });
        } else if (naKolki && !zaj.has(kl)) out.push({ el: e, z });
      }
    }
    return out;
  }
  // Z miejsc zostają tylko te, w których część naprawdę się zmieści: próbnie ją tam stawiamy i sprawdzamy, czy nic
  // nowego w nic nie wchodzi i czy nic nie ostrzega. Programu nie da się użyć do postawienia części w kolizji.
  // Czy część wchodzi w to, do czego jest przypięta, poza swoim „uchem” (bryłą wokół zaczepu mocowania) — przybliżenie
  // pudełkami do wyboru ustawienia przy budowaniu maszyn (np. łyżka nie może leżeć łopatą w ramieniu).
  wchodziWRodzica(e) {
    const r = e.rodzic != null && this.el(e.rodzic); if (!r || r.typ === 'os') return false;
    const u = this.uklad();
    // pudełka brył w układzie części, obrócone razem z nią (belka ustawiona skośnie nie robi wielkiego pudełka)
    const pudla = el => { const me = u.get(el.id).m, osie = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => kierunek(me, v));
      return this.bryla(el).filter(b => b.rola !== 'otwor').map(b => { const p = K.pudelko([b]); if (!p) return null; const c = p.min.map((v, i) => (v + p.max[i]) / 2); return { lok: p, obb: { c: punkt(me, c), u: osie, h: p.max.map((v, i) => (v - p.min[i]) / 2) } }; }).filter(Boolean); };
    const z0 = this.zaczep(e, e.zaczep), ucho = z0 && z0.p;
    const moje = pudla(e).filter(p => !(ucho && [0, 1, 2].every(i => ucho[i] >= p.lok.min[i] - 0.5 && ucho[i] <= p.lok.max[i] + 0.5))), jego = pudla(r);
    return moje.some(p => jego.some(q => obbNachodza(p.obb, q.obb)));
  }

  // Sprawdza ściśle (bez zmniejszania kul i walców, z małym progiem): przybliżenie z pudełek przepuszczało części, które
  // na prawdziwych bryłach w siebie wchodziły (zgłoszenie 3.12.2026: zderzak przy kole).
  bezKolizji(miejsca, postaw) {
    const sc = this.scisle; this.scisle = true; this.zmiana();
    try { return this.bezKolizjiScisle(miejsca, postaw); } finally { this.scisle = sc; this.zmiana(); }
  }
  bezKolizjiScisle(miejsca, postaw) {
    const zle0 = new Set(this.uwagi().keys()), out = [];
    for (const mj of miejsca) {
      const stan = this.elementy.slice(), kopie = stan.map(e => ({ ...e, parametry: { ...e.parametry } })), nast = this.nast, sp = this.spiecia;
      let dobrze = false;
      try {
        const e = postaw(mj);
        if (e) { const nowe = new Set(this.elementy.map(x => x.id)); for (const x of stan) nowe.delete(x.id); nowe.add(e.id);
          dobrze = ![...this.uwagi().keys()].some(id => !zle0.has(id)) && ![...nowe].some(id => this.el(id) && this.uklad().get(id).ostrzezenia.length); }
      } catch (err) { dobrze = false; }
      // cofnięcie próby: te same obiekty elementów z dawnymi polami
      stan.forEach((e, i) => { for (const k of Object.keys(e)) if (!(k in kopie[i])) delete e[k]; Object.assign(e, kopie[i]); });
      this.elementy = stan; this.nast = nast; this.spiecia = sp; this.zmiana();
      if (dobrze) out.push(mj);
    }
    return out;
  }
  // otwór przelotowy, w którym nic nie siedzi (ani oś, ani kołek w którymś końcu)
  wolnyPrzelot(e, z) { return !this.elementy.some(x => x.rodzic === e.id && x.zaczepRodzica === z.id); }

  /* ---------- zmiany ---------- */
  nowy(typ, o = {}) {
    const c = this.czesc({ typ }), e = { id: this.nast++, typ, parametry: null, rodzic: null, zaczep: null, zaczepRodzica: null, obrot: 0, lustro: false, kat: 0, ...o };
    e.parametry = { ...K.domyslne(c), ...(o.parametry || {}) };
    this.elementy.push(e); this.zmiana(); return e;
  }
  // część przypięta do miejsca (albo pierwsza, gdy model jest pusty); par: parametry inne niż domyślne (powielanie)
  dodaj(typ, miejsce, par) {
    const c = this.czesc({ typ }); if (par) par = this.poprawione(c, par);
    const o = par ? { parametry: par } : {};
    if (!miejsce) { if (c.lacznik || this.naOsi(typ) && !c.mozeSam) throw new Error('ta część potrzebuje miejsca'); return this.nowy(typ, o); }
    if (typ === 'os' && miejsce.z.typ === 'krzyzowy') {   // oś wciśnięta w otwór krzyżowy: jednym końcem równo z częścią, reszta wystaje
      const h = Math.round(((miejsce.z.dlugosc || 0) + 2) / M), dl = par && par.dlugosc ? par.dlugosc : 3;
      return this.nowy('os', { parametry: { dlugosc: dl, wysun: par && par.wysun ? par.wysun : -(dl - h) }, rodzic: miejsce.el.id, zaczep: 'poz:0', zaczepRodzica: miejsce.z.id });
    }
    if (typ === 'os') {   // oś przez otwór: najkrótsza, która wystaje po module z każdej strony (chyba że podano długość)
      const szer = Math.round(((miejsce.z.dlugosc || 0) + 2) / M), dl = par && par.dlugosc ? par.dlugosc : DL_OSI.find(x => x >= szer + 2) || DL_OSI[DL_OSI.length - 1];
      return this.nowy('os', { parametry: { dlugosc: dl, ...(par && par.wysun ? { wysun: par.wysun } : {}) }, rodzic: miejsce.el.id, zaczep: 'poz:0', zaczepRodzica: miejsce.z.id });
    }
    // silnik na osi: wyjściem do środka osi, korpusem na zewnątrz
    if (miejsce.el.typ === 'os' && c.silnik) {   // oś musi sięgać do wnętrza silnika: gdy jest za krótka, dostaje najbliższą dłuższą
      const os = miejsce.el, trzeba = Math.abs(miejsce.z.k) + 1;
      if (this.parametry(os).dlugosc < trzeba) { os.parametry.dlugosc = DL_OSI.find(x => x >= trzeba) || DL_OSI[DL_OSI.length - 1]; this.zmiana(); }
    }
    if (miejsce.el.typ === 'os' && c.silnik) return this.nowy(typ, { ...o, rodzic: miejsce.el.id, zaczep: 'wyjscie', zaczepRodzica: miejsce.z.id, lustro: miejsce.z.k > 0 });
    if (miejsce.el.typ === 'os') return this.nowy(typ, { ...o, rodzic: miejsce.el.id, zaczep: K.mocowanie(this.kat, c, K.domyslne(c))[0], zaczepRodzica: miejsce.z.id, lustro: miejsce.z.k < 0 });
    if (this.parami(typ)) return this.dodajKola(miejsce.el, miejsce.z.id, par, typ);
    const e = this.nowy(typ, { ...o, rodzic: miejsce.el.id, zaczepRodzica: miejsce.z.id, ...(miejsce.strona ? { strona: miejsce.strona } : {}) });
    e.zaczep = this.mocowanie(e)[0]; this.zmiana();
    this.kolki(e); this.samLuz(e);
    if (c.silnik) this.silnikCzolem(e);
    return e;
  }
  // Korpus silnika jest trzymany, gdy silnik jest przypięty do części (kołkami), a nie wisi na samej osi; silnik na osi
  // trzyma dopiero spięcie z czymś jeszcze. Tylko trzymany silnik napędza — inaczej kręciłby sam sobą.
  // Zasilanie (Michał, 3.12.2026: „a gdzie w tym wszystkim jest bateria?”): silnik kręci tylko wtedy, gdy w modelu jest
  // skrzynka baterii (część z „zasila” w przepisie). bezBaterii() — silniki, które z tego powodu stoją.
  zasilany() { return this.elementy.some(e => { const c = this.czesc(e); return !!(c && c.zasila); }); }
  bezBaterii() { return this.zasilany() ? [] : this.elementy.filter(e => { const c = this.czesc(e); return !!(c && c.silnik); }).map(e => e.id); }
  silnikTrzyma(e) { const r = e.rodzic != null && this.el(e.rodzic); return !r || r.typ !== 'os' || this.spiecia.some(s => s.a === e.id || s.b === e.id); }
  // Silnik przypięty do belki albo ramy staje do niej czołem: wyjście trafia w sąsiedni otwór (oś przejdzie przez belkę),
  // a dwa otwory czoła biorą kołki. Gdy tak się nie da (za mało otworów), zostaje przypięty bokiem.
  // cel = { p, n }: wyjście ma trafić dokładnie w tę oś (otwór, w którym siedzi oś napędowa).
  silnikCzolem(e, cel) {
    const r = e.rodzic != null && this.el(e.rodzic); if (!r || r.typ === 'os' || !e.strona) return false;
    const z0 = e.zaczep, o0 = e.obrot || 0, otw = cel ? [cel] : this.zaczepy(r).filter(z => z.typ === 'okragly' && z.przelotowy && z.rola === 'gniazdo').map(z => this.wSwiecie(r, z));
    for (const zid of this.zaczepy(e).filter(z => z.grupa === 'czolo').map(z => z.id)) for (let o = 0; o < 4; o++) {
      e.zaczep = zid; e.obrot = o; this.zmiana(); this.kolki(e);
      const w = this.wSwiecie(e, this.zaczep(e, 'wyjscie')).p;
      if (this.elementy.filter(x => x.nalezy === e.id).length === 2 && otw.some(({ p, n }) => { const d = [w[0] - p[0], w[1] - p[1], w[2] - p[2]], t = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; return Math.hypot(d[0] - t * n[0], d[1] - t * n[1], d[2] - t * n[2]) < 1; })) return true;
    }
    e.zaczep = z0; e.obrot = o0; this.zmiana(); this.kolki(e); return false;
  }
  // Oś, którą kręci silnik: włożona w jego wyjście albo przechodząca przez nie (oś siedzi w ramie, a silnik jest
  // przypięty do ramy tak, że jego wyjście leży na tej osi).
  osSilnika(e) {
    const wl = this.dzieci(e.id).find(d => d.typ === 'os' && d.zaczepRodzica === 'wyjscie'); if (wl) return wl;
    if (e.rodzic == null || this.el(e.rodzic).typ === 'os') return this.el(e.rodzic) || null;
    const zw = this.zaczep(e, 'wyjscie'); if (!zw) return null; const w = this.wSwiecie(e, zw).p, u = this.uklad();
    for (const os of this.elementy) {
      if (os.typ !== 'os') continue; const m = u.get(os.id).m, a = [m[4], m[5], m[6]], d = [w[0] - m[12], w[1] - m[13], w[2] - m[14]], t = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
      if (Math.abs(t) <= this.parametry(os).dlugosc * M / 2 + 1 && Math.hypot(d[0] - a[0] * t, d[1] - a[1] * t, d[2] - a[2] * t) < 1) return os;
    }
    return null;
  }
  // ---------- pasy: łańcuch, gumka, lina z hakiem ----------
  // promień, na którym pracuje pas: zębatka — promień podziałowy (zęby × 1,25), koło pasowe i bęben — pole „pas” przepisu
  promienPasa(e) {
    const c = e && this.czesc(e); if (!c) return 0;
    try { if (!c.lacznik && (typeof c.pas === 'string' || typeof c.pas === 'number')) return K.wartosc(this.kat, c, this.parametry(e), c.pas); } catch (err) { return 0; }
    try { if (c.zebatka !== undefined && (!c.zazebienie || ['czolowa', 'podwojna'].includes(c.zazebienie)) && !c.osZebow) return K.wartosc(this.kat, c, this.parametry(e), c.zebatka) * 1.25; } catch (err) { return 0; }
    return 0;
  }
  // części, na które da się założyć pas danego rodzaju: łańcuch — zębatki czołowe, gumka — koła pasowe, lina — bęben
  dlaPasa(rodzaj, e) {
    const c = this.czesc(e); if (!c || c.lacznik || e.rodzic == null) return false;
    if (rodzaj === 'lancuch') return c.zebatka !== undefined && this.promienPasa(e) > 0;
    if (rodzaj === 'gumka') return e.typ === 'kolo-pasowe' && this.promienPasa(e) > 0;
    if (rodzaj === 'lina') return c.pas !== undefined && e.typ !== 'kolo-pasowe' && this.promienPasa(e) > 0 && !this.pasy.some(p => p.rodzaj === 'lina' && p.a === e.id);
    return false;
  }
  // oś i środek części, na której pracuje pas (w świecie)
  osPasa(e) { const m = this.uklad().get(e.id).m; return { c: punkt(m, [0, 0, 0]), n: kierunek(m, [0, 1, 0]), r: this.promienPasa(e) }; }
  // czy pas między a i b ma sens: osie równoległe, jedna płaszczyzna, części nie stykają się (pas idzie między nimi)
  pasPasuje(rodzaj, a, b) {
    if (!a || !b || a === b || !this.dlaPasa(rodzaj, a) || !this.dlaPasa(rodzaj, b)) return false;
    if (this.pasy.some(p => (p.a === a.id && p.b === b.id) || (p.a === b.id && p.b === a.id))) return false;
    return this.pasLezy(a, b);
  }
  // ułożenie: osie równoległe, obie części w jednej płaszczyźnie, nie za blisko i nie za daleko
  pasLezy(a, b) {
    const A = this.osPasa(a), B = this.osPasa(b); if (Math.abs(A.n[0] * B.n[0] + A.n[1] * B.n[1] + A.n[2] * B.n[2]) < 0.999) return false;
    const d = [0, 1, 2].map(i => B.c[i] - A.c[i]), wz = d[0] * A.n[0] + d[1] * A.n[1] + d[2] * A.n[2], odl = Math.hypot(...d.map((v, i) => v - wz * A.n[i]));
    return Math.abs(wz) <= 4 && odl >= A.r + B.r + 6 && odl <= 600;
  }
  dodajPas(rodzaj, a, b) {
    if (rodzaj === 'lina' ? !this.dlaPasa('lina', a) : !this.pasPasuje(rodzaj, a, b)) return null;
    const p = { id: this.nast++, rodzaj, a: a.id }; if (rodzaj === 'lina') { p.dl = 120; p.nawin = 0; } else p.b = b.id;
    this.pasy.push(p); this.zmiana(); return p;
  }
  // długość liny pod bębnem (jednostki): skraca się albo wydłuża razem z obrotem bębna (nawin — stopnie, bez zawijania)
  // pasy z pliku: tylko między istniejącymi częściami, które mogą je nosić (te same warunki co przy zakładaniu
  // w oknie, poza ułożeniem — to, że pas przestał pasować, pokazuje ostrzeżenie); lina w granicach swojej długości
  czytajPasy(lista, el, sid) {
    const out = [];
    for (const x of Array.isArray(lista) ? lista.slice(0, 200) : []) {
      if (!x || !Number.isInteger(x.id) || x.id < 1 || x.id > 1e9 || sid.has(x.id) || !['lancuch', 'gumka', 'lina'].includes(x.rodzaj)) continue;
      const a = el(x.a), b = x.rodzaj === 'lina' ? null : el(x.b); if (!a || (x.rodzaj !== 'lina' && (!b || a === b))) continue;
      if (!this.dlaPasa(x.rodzaj, a) || (b && !this.dlaPasa(x.rodzaj, b))) continue;
      if (x.rodzaj === 'lina' && out.some(p => p.rodzaj === 'lina' && p.a === a.id)) continue;
      const p = { id: x.id, rodzaj: x.rodzaj, a: a.id }; if (b) p.b = b.id;
      if (x.rodzaj === 'lina') {
        p.dl = Math.max(20, Math.min(2000, Number.isFinite(+x.dl) ? +x.dl : 120));
        const st = this.promienPasa(a) * Math.PI / 180, n = Number.isFinite(+x.nawin) ? +x.nawin : 0;
        p.nawin = Math.max((-p.dl - 40) / st, Math.min((p.dl - 12) / st, n));   // 12 ≤ długość pod bębnem ≤ 2·dl + 40
      }
      sid.add(x.id); out.push(p);
    }
    return out;
  }
  dlugoscLiny(p) { const b = this.el(p.a), r = b ? this.promienPasa(b) : 0; return p.dl - r * (p.nawin || 0) * Math.PI / 180; }
  usunPas(id) { const n = this.pasy.length; this.pasy = this.pasy.filter(p => p.id !== id); this.zmiana(); return this.pasy.length !== n; }
  // Napęd maszyny w dwóch odmianach: silnik (z tym, co go trzyma i łączy z osią napędową) i ręka (korba albo pokrętło,
  // czasem z własną przekładnią). W modelu jest zawsze jedna z nich, druga leży w schowku — przełącznik „Silnik” je
  // zamienia. this.naped = { silnik: [id…], reka: [id…], schowek: [elementy], spiecia: [spięcia schowanych części] }.
  napedTeraz() { if (!this.naped) return null; const zyje = id => !!this.el(id); return this.naped.silnik.some(zyje) ? 'silnik' : this.naped.reka.some(zyje) ? 'reka' : this.naped.schowek.length ? (this.naped.schowek.some(e => this.naped.silnik.includes(e.id)) ? 'reka' : 'silnik') : null; }
  // zamiana jest możliwa tylko wtedy, gdy każda schowana część ma gdzie wrócić (rodzic w modelu albo w schowku) —
  // inaczej część by zniknęła po cichu (np. ktoś usunął oś, na której siedziała korba)
  mozePrzelaczycNaped() {
    if (!this.naped || !this.naped.schowek.length) return false;
    const w = new Set(this.naped.schowek.map(e => e.id)), ma = id => id == null || !!this.el(id) || w.has(id);
    return this.naped.schowek.every(e => ma(e.rodzic) && ma(e.nalezy) && (e.spina == null || this.naped.spiecia.some(x => x.id === e.spina) || this.spiecia.some(x => x.id === e.spina)));
  }
  przelaczNaped() {
    if (!this.naped || (this.naped.schowek.length && !this.mozePrzelaczycNaped())) return false;
    const teraz = this.napedTeraz(), zdejmij = new Set(teraz === 'silnik' ? this.naped.silnik : teraz === 'reka' ? this.naped.reka : []);
    // kołki, to, co siedzi na zdejmowanych częściach, i kołki spięć z nimi (kołek spięcia siedzi w drugiej części)
    let ile = -1;
    while (ile !== zdejmij.size) { ile = zdejmij.size;
      const sp = new Set(this.spiecia.filter(x => zdejmij.has(x.a) || zdejmij.has(x.b)).map(x => x.id));
      for (const e of this.elementy) if ((e.nalezy != null && zdejmij.has(e.nalezy)) || (e.rodzic != null && zdejmij.has(e.rodzic)) || (e.spina != null && sp.has(e.spina))) zdejmij.add(e.id); }
    const wraca = this.naped.schowek, wracaSp = this.naped.spiecia;
    this.naped.schowek = this.elementy.filter(e => zdejmij.has(e.id)); this.naped.spiecia = this.spiecia.filter(x => zdejmij.has(x.a) || zdejmij.has(x.b));
    this.elementy = this.elementy.filter(e => !zdejmij.has(e.id)); this.spiecia = this.spiecia.filter(x => !zdejmij.has(x.a) && !zdejmij.has(x.b));
    // wracają tylko części, które mają do czego wrócić (ich rodzic dalej jest w modelu albo wraca razem z nimi)
    const idw = new Set(wraca.map(e => e.id)); let zmiana = true, zywe = wraca.slice();
    while (zmiana) { zmiana = false; for (const e of zywe.slice()) { const r = e.rodzic; if (r != null && !this.el(r) && !zywe.some(x => x.id === r)) { zywe = zywe.filter(x => x !== e); zmiana = true; } } }
    this.elementy.push(...zywe); const zy = new Set(this.elementy.map(e => e.id));
    this.spiecia.push(...wracaSp.filter(x => zy.has(x.a) && zy.has(x.b)));
    // pasy (łańcuch, gumka, lina) na zdejmowanych częściach idą do schowka i wracają razem z nimi
    const wracaPasy = this.naped.pasy || [], naPasie = p => zdejmij.has(p.a) || (p.b != null && zdejmij.has(p.b));
    this.naped.pasy = this.pasy.filter(naPasie); this.pasy = this.pasy.filter(p => !naPasie(p));
    this.pasy.push(...wracaPasy.filter(p => zy.has(p.a) && (p.b == null || zy.has(p.b))));
    this.zmiana(); return true;
  }
  // Silnik, który da się zdjąć jednym ruchem: przypięty do części (nie do osi), nic na nim nie siedzi, a oś, którą
  // kręci, trzyma się ramy sama.
  silnikZdejmowalny(e) { return !!this.czesc(e).silnik && e.rodzic != null && this.el(e.rodzic).typ !== 'os' && this.dzieci(e.id).every(d => d.nalezy === e.id) && !this.spiecia.some(s => s.a === e.id || s.b === e.id) && !!this.osSilnika(e); }
  // osie, na które można próbować założyć silnik: siedzą w przelotowym otworze części (nie w silniku ani na innej osi)
  osieNaSilnik() { return this.elementy.filter(o => { if (o.typ !== 'os' || o.rodzic == null) return false; const r = this.el(o.rodzic), z = r.typ !== 'os' && !this.czesc(r).silnik && this.zaczep(r, o.zaczepRodzica); return !!z && z.typ === 'okragly' && !!z.przelotowy; }); }
  // Zakłada silnik na oś siedzącą w otworze belki albo ramy: przypina go czołem do tej części (po jednej albo drugiej
  // stronie), wyjściem na oś. Oś jest w razie potrzeby wydłużana albo skracana od strony silnika tak, żeby kończyła się
  // w jego wyjściu; części na osi zostają tam, gdzie były. Oddaje silnik albo null (wtedy model jest nietknięty).
  silnikNaOs(os, par) {
    const r = os && os.typ === 'os' && os.rodzic != null && this.el(os.rodzic); if (!r || r.typ === 'os' || this.czesc(r).silnik) return null;
    const zr = this.zaczep(r, os.zaczepRodzica); if (!zr || zr.typ !== 'okragly' || !zr.przelotowy) return null;
    if (this.elementy.some(e => this.czesc(e).silnik && this.osSilnika(e) === os)) return null;
    const cel = this.wSwiecie(r, zr), stan = () => JSON.stringify(this.doPliku()), przed = stan(), uw0 = this.uwagi().size;
    const cofnij = () => { this.zPliku(JSON.parse(przed)); return null; };
    const odl = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const kandydaci = this.miejsca('silnik').filter(x => x.el === r && x.strona && Math.abs(odl(this.wSwiecie(r, x.z).p, cel.p) - M) < 1);
    for (const mj of kandydaci) {
      const id = os.id, e = this.dodaj('silnik', { el: this.el(r.id), z: mj.z, strona: mj.strona }, par);
      if (!this.silnikCzolem(e, cel)) { os = (cofnij(), this.el(id)); continue; }
      // koniec osi po stronie silnika ma wypaść w wyjściu (od pół modułu przed jego środkiem do pół modułu za nim)
      const o = this.el(id), mo = this.uklad().get(o.id).m, a = [mo[4], mo[5], mo[6]], w = this.wSwiecie(e, this.zaczep(e, 'wyjscie')).p;
      const t = (w[0] - mo[12]) * a[0] + (w[1] - mo[13]) * a[1] + (w[2] - mo[14]) * a[2], zn = Math.sign(t) || 1, dl = this.parametry(o).dlugosc;
      // koniec osi (w połówkach modułu od jej środka; teraz dl) ma wypaść w wyjściu: od jego środka do pół modułu za nim. Oś zmienia długość o całe moduły, tylko od strony silnika (d połówek, parzyste).
      const lo = Math.abs(t) / (M / 2) - dl, hi = Math.abs(t) / (M / 2) + 1 - dl, moze = [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10].filter(d => d >= lo - 0.01 && d <= hi + 0.01 && DL_OSI.includes(dl + d / 2));
      let dobrze = false;
      if (moze.length) {
        const d = moze[0], dzieci = this.dzieci(o.id).filter(c => c.id !== e.id).map(c => [c, /^poz:(-?\d+)$/.exec(c.zaczepRodzica || '')]);
        if (!d) dobrze = true;
        // środek osi przesuwa się o d/2 połówek w stronę silnika (zn w układzie osi); części i otwór zostają w miejscu
        else if (!this.spiecia.some(sp => sp.a === o.id || sp.b === o.id) && dzieci.every(([, k]) => k && Math.abs(+k[1] - zn * d / 2) <= dl + d / 2)) {
          o.parametry = { ...o.parametry, dlugosc: dl + d / 2, wysun: this.wysun(o) - zn * d / 2 };
          for (const [c, k] of dzieci) c.zaczepRodzica = 'poz:' + (+k[1] - zn * d / 2);
          this.zmiana(); dobrze = true;
        }
      }
      if (dobrze && this.osSilnika(e) === o && this.uwagi().size <= uw0 && !this.uklad().get(e.id).ostrzezenia.length) return e;
      os = (cofnij(), this.el(id));
    }
    return null;
  }
  poprawione(c, par) { const o = {}; for (const p of c.parametry) o[p.id] = K.popraw(p, par && Object.hasOwn(par, p.id) ? par[p.id] : p.domyslnie); return o; }
  // Kołki elementu od nowa: w otwory rodzica, w które trafiają otwory elementu — pierwszy (mocowanie) i najdalszy od niego.
  kolki(e) {
    this.elementy = this.elementy.filter(x => !(x.nalezy === e.id && this.czesc(x).lacznik && x.typ !== 'os')); this.zmiana();
    const r = e.rodzic != null && this.el(e.rodzic); if (!r || this.czesc(e).lacznik || this.czesc(r).lacznik) return;
    // pierwszy kołek siedzi w otworze, którym część jest przypięta (belkę można przypiąć dowolnym jej otworem)
    const mc0 = this.mocowanie(e), mc = e.zaczep && e.zaczep !== mc0[0] ? [e.zaczep, ...mc0.filter(x => x !== e.zaczep)] : mc0, cz = this.zaczep(e, mc[0]); if (!cz || cz.typ !== 'okragly') return;
    const u = this.uklad(), me = u.get(e.id).m, cele = this.styki(r, u);
    // otwory elementu: zaczepy mocowania, a dla belek wszystkie otwory
    const moje = this.czesc(e).kolkiWszedzie ? this.zaczepy(e).filter(z => z.typ === 'okragly') : mc.map(id => this.zaczep(e, id)).filter(Boolean);
    // otwór rodzica, w którym siedzi już oś, cudzy kołek albo inna część, nie dostaje kołka
    const obce = this.elementy.filter(x => x.rodzic === r.id && x.id !== e.id && x.nalezy !== e.id), wolny = o => !obce.some(x => x.zaczepRodzica === o.z.id && (!x.strona || !o.strona || x.strona === o.strona));
    const trafione = [];
    for (const z of moje) { const q = punkt(me, styk(z, -1).p), t = cele.find(o => blisko(o.p, q)); if (t && (z.id === mc[0] || wolny(t))) trafione.push({ t, q, pierwszy: z.id === mc[0] }); }
    const p0 = trafione.find(x => x.pierwszy); if (!p0) return;
    const reszta = trafione.filter(x => x !== p0).sort((a, b) => Math.hypot(...b.q.map((v, i) => v - p0.q[i])) - Math.hypot(...a.q.map((v, i) => v - p0.q[i])));
    // sztywno (dwa kołki z tarciem) czy luźno (jeden bez tarcia): jak ustawiono, a belka bez ustawienia — według tego,
    // czy drugi otwór w coś trafia
    const luz = e.luz !== undefined ? !!e.luz : this.czesc(e).kolek === 'kolek-bez-tarcia' || (!!this.czesc(e).kolkiWszedzie && !reszta.length);
    const typ = luz ? 'kolek-bez-tarcia' : 'kolek-tarcie';
    for (const x of [p0, ...(!luz && (mc.length > 1 || this.czesc(e).kolkiWszedzie) ? reszta.slice(0, 1) : [])])
      this.nowy(typ, { rodzic: r.id, zaczep: 'srodek', zaczepRodzica: x.t.z.id, nalezy: e.id, ...(x.t.strona ? { strona: x.t.strona } : {}) });
  }
  samLuz() {}   // dawniej zapisywało luz w elemencie; teraz wynika on z kołków (luzny)
  // własne otwory, którymi część na kołkach może być przypięta zamiast obecnego (ten sam rodzaj i kierunek), po kolei
  wlasneOtwory(e) {
    if (!this.naKolkach(e)) return [];
    const z0 = this.zaczep(e, e.zaczep); if (!z0) return [];
    return this.zaczepy(e).filter(z => z.typ === z0.typ && !!z.przelotowy === !!z0.przelotowy && !z.poza && z.n.every((v, i) => Math.abs(v - z0.n[i]) < 0.01)).map(z => z.id);
  }
  // przypina część następnym (d = 1) albo poprzednim (−1) własnym otworem: część przesuwa się o otwór wzdłuż siebie
  zmienOtwor(e, d) {
    const l = this.wlasneOtwory(e), i = l.indexOf(e.zaczep); if (i < 0 || !l[i + d]) return false;
    e.zaczep = l[i + d]; this.zmiana(); this.kolki(e); this.samLuz(e); return true;
  }
  // czy element siedzi na kołkach (wtedy można go obracać co 90°)
  naKolkach(e) { const r = e.rodzic != null && this.el(e.rodzic), z = r && r.typ !== 'os' && e.zaczep && this.zaczep(e, e.zaczep); return !!z && z.typ === 'okragly' && !this.czesc(e).lacznik; }
  // przełącza część na kołkach między „na sztywno” (dwa kołki) a „obraca się” (jeden kołek bez tarcia)
  ustawLuz(e, v) {
    if (this.naOsiLuzno(e)) { e.luz = !!v; this.zmiana(); return true; }   // na osi: kąt zostaje (tak stoi druga ściana)
    if (!this.naKolkach(e)) return false; e.luz = !!v; if (!v) e.kat = 0; this.zmiana(); this.kolki(e); return true;
  }
  // część z okrągłym otworem nasadzona na oś
  naOsiLuzno(e) { const r = e.rodzic != null && this.el(e.rodzic), z = r && r.typ === 'os' && !this.czesc(e).lacznik && this.zlacze(e); return !!z && z.luzna; }
  // czy część da się przełączać między „obraca się” a „na sztywno”
  maLuz(e) { return this.naKolkach(e) || this.naOsiLuzno(e); }
  // część na krzyżu osi można przełożyć o ćwierć obrotu (np. drugą korbę naprzeciw pierwszej)
  naKrzyzu(e) { const r = e.rodzic != null && this.el(e.rodzic), z = r && r.typ === 'os' && !this.czesc(e).lacznik && this.zlacze(e); return !!z && z.swoboda === 'sztywno'; }
  obroc(e) {
    if (this.naKrzyzu(e)) { e.obrot = ((e.obrot || 0) + 1) % 4; this.zmiana(); return true; }
    if (!this.naKolkach(e)) return false; e.obrot = ((e.obrot || 0) + 1) % 4; this.zmiana(); this.kolki(e); return true;
  }
  // wszystko, co siedzi na elemencie (z nim samym)
  galaz(id) {
    const out = new Set([id]); let ile = 0;
    while (ile !== out.size) { ile = out.size; for (const e of this.elementy) if ((e.rodzic != null && out.has(e.rodzic)) || (e.nalezy != null && out.has(e.nalezy))) out.add(e.id); }
    return out;
  }
  // para kół na osi dodanej razem z nimi: przenosi się ją w całości
  zestawKol(e) { const r = e.rodzic != null && this.el(e.rodzic), p = e.para != null && this.el(e.para); return !!(r && r.typ === 'os' && r.auto && p && p.rodzic === r.id); }
  // miejsca, w które można przenieść element: para kół z osią idzie do innego otworu, reszta jak przy dodawaniu
  miejscaDla(e) {
    // para kół: do innego otworu idzie cała oś; jedno koło można też przełożyć na inne miejsce na osiach
    if (this.zestawKol(e)) return [...this.miejsca('os', this.galaz(e.rodzic)), ...this.miejsca(e.typ, this.galaz(e.id), this.parametry(e), true)];
    return this.miejsca(e.typ, this.galaz(e.id), this.parametry(e), this.parami(e.typ));
  }
  przenies(e, miejsce) {
    if (this.zestawKol(e) && miejsce.el.typ !== 'os' && miejsce.z.przelotowy && !miejsce.strona) e = this.el(e.rodzic);
    if (this.galaz(e.id).has(miejsce.el.id)) return false;
    if (e.typ === 'os') {   // oś (z tym, co na niej siedzi) do innego otworu: części stają przy bokach nowego rodzica
      const h = this.polOtworu(e); e.rodzic = miejsce.el.id; e.zaczepRodzica = miejsce.z.id; delete e.strona; this.zmiana(); this.dopasujOs(e, h); return true;
    }
    const stary = e.rodzic != null && this.el(e.rodzic);
    e.rodzic = miejsce.el.id; e.zaczepRodzica = miejsce.z.id; delete e.strona; e.lustro = false;
    if (miejsce.el.typ === 'os') e.lustro = miejsce.z.k < 0; else if (miejsce.strona) e.strona = miejsce.strona;
    this.zmiana(); this.kolki(e); this.samLuz(e);
    if (stary && stary.typ === 'os' && stary.auto && stary.id !== e.rodzic && !this.dzieci(stary.id).length) this.usun(stary.id);   // oś dodana z kołami znika, gdy nic na niej nie zostało
    return true;
  }
  // Lustro: taka sama część po drugiej stronie (odbicie względem płaszczyzny XZ rodzica; na osi — po drugiej stronie jej
  // środka). Oddaje nowy element, null, gdy część stoi na środku, albo false, gdy po drugiej stronie nie ma wolnego miejsca.
  lustro(e) {
    const r = e.rodzic != null && this.el(e.rodzic); if (!r) return false;
    const z = this.zaczep(r, e.zaczepRodzica); if (!z) return false;
    let o;
    if (r.typ === 'os') {
      if (!z.k) return null;
      if (!this.wolneNaOsi(r, this.naOsi(e.typ, this.parametry(e)) || 1).includes(-z.k)) return false;
      o = { zaczepRodzica: 'poz:' + (-z.k), lustro: z.k > 0 };
    } else if (e.typ === 'os') return null;   // oś przechodzi przez środek
    else {
      const s = styk(z, e.strona), cel = s.p.map((v, i) => (i === 1 ? -v : v));
      if (Math.abs(s.p[1]) < 0.5 && (e.obrot || 0) % 2 === 0) return null;
      const zaj = this.zajete(), m = this.uklad().get(r.id).m, t = this.styki(r).find(x => blisko(x.p, punkt(m, cel)));
      if (!t || zaj.has(r.id + '|' + t.z.id) || (t.strona && zaj.has(r.id + '|' + t.z.id + '|' + t.strona))) return false;
      o = { zaczepRodzica: t.z.id, obrot: (4 - (e.obrot || 0)) % 4, ...(t.strona ? { strona: t.strona } : {}) };
    }
    const k = this.nowy(e.typ, { parametry: { ...e.parametry }, rodzic: r.id, zaczep: e.zaczep, ...o });
    // część, której mocowanie nie leży na jej środku (np. kadłub), po drugiej stronie nie stanęłaby jak w lustrze
    if (r.typ !== 'os') {
      const doR = odwroc(this.uklad().get(r.id).m), sr = x => { const b = this.pudlo(x); return b ? punkt(doR, b.min.map((v, i) => (v + b.max[i]) / 2)) : null; }, a = sr(e), b = sr(k);
      if (a && b && (Math.abs(a[0] - b[0]) > 0.5 || Math.abs(a[1] + b[1]) > 0.5 || Math.abs(a[2] - b[2]) > 0.5)) { this.usun(k.id); return false; }
    }
    this.kolki(k);
    if (e.para == null) { e.para = k.id; k.para = e.id; }
    return k;
  }
  // para kół na osi przez otwór przelotowy rodzica
  dodajKola(r, zid, par, typ = 'kolo') {
    const z = this.zaczep(r, zid), kolo = this.kat.czesci[typ], pk = this.poprawione(kolo, par), s = this.naOsi(typ, pk) || 1, mc = K.mocowanie(this.kat, kolo, pk)[0];
    const szer = Math.round(((z && z.dlugosc) || 0) / M + 0.1);   // przelot w modułach (dlugosc to wymiar minus luz)
    const L = DL_OSI.find(x => x >= szer + 2 * s) || DL_OSI[DL_OSI.length - 1];
    const os = this.nowy('os', { parametry: { dlugosc: L }, rodzic: r.id, zaczep: 'poz:0', zaczepRodzica: zid, auto: true });
    const a = this.nowy(typ, { parametry: { ...pk }, rodzic: os.id, zaczep: mc, zaczepRodzica: 'poz:' + Math.min(L - s, szer + s) });
    const b = this.nowy(typ, { parametry: { ...pk }, rodzic: os.id, zaczep: mc, zaczepRodzica: 'poz:' + (-Math.min(L - s, szer + s)), lustro: true });
    a.para = b.id; b.para = a.id;
    return a;
  }
  /* ---------- części idą za zmianą wymiarów rodzica ---------- */
  // Oś po zmianie otworu, w którym siedzi (inna szerokość rodzica albo inny otwór): to, co jest na niej nasadzone,
  // trzyma się boków rodzica, a oś dodana razem z kołami dostaje długość, na której wszystko się mieści.
  dopasujOs(os, hStare) {
    const dh = this.polOtworu(os) - hStare, k0 = this.wysun(os);
    if (dh) for (const d of this.dzieci(os.id)) { const k = /^poz:(-?\d+)$/.exec(d.zaczepRodzica || ''); if (k && +k[1] !== k0) d.zaczepRodzica = 'poz:' + (+k[1] + Math.sign(+k[1] - k0) * dh); }
    if (dh) this.dlugoscOsi(os);
    this.zmiana();
  }
  dlugoscOsi(os) {
    if (!os.auto) return;
    let trzeba = 0;
    for (const d of this.dzieci(os.id)) { const k = /^poz:(-?\d+)$/.exec(d.zaczepRodzica || ''); if (k) trzeba = Math.max(trzeba, Math.abs(+k[1]) + (this.naOsi(d.typ, this.parametry(d)) || 1)); }
    if (trzeba) os.parametry.dlugosc = DL_OSI.find(x => x >= trzeba) || DL_OSI[DL_OSI.length - 1];
  }
  // Gdzie stoją części przypięte do elementu, zanim zmieni wymiary: punkt przypięcia i środek części w układzie elementu.
  kotwice(e) {
    if (this.czesc(e).lacznik) return null;
    const b = K.pudelko(this.bryla(e)); if (b.min[0] === Infinity) return null;
    const doE = odwroc(this.uklad().get(e.id).m), lista = [];
    for (const d of this.dzieci(e.id)) {
      if (this.czesc(d).lacznik && d.typ !== 'os') continue;   // kołki stawia się od nowa
      const z = this.zaczep(e, d.zaczepRodzica); if (!z || z.poza) continue;
      const s = d.typ === 'os' ? z : styk(z, d.strona), pd = this.pudlo(d);
      lista.push({ d, z, p: s.p, n: s.n, c: pd ? punkt(doE, pd.min.map((v, i) => (v + pd.max[i]) / 2)) : s.p, h: d.typ === 'os' ? this.polOtworu(d) : 0 });
    }
    return { b, lista };
  }
  // Po zmianie wymiarów: część, która stała przy krawędzi, zostaje przy tej krawędzi, a część ze środka — na środku.
  // Każda trafia do najbliższego pasującego otworu; dwie części nie dostają tego samego.
  zakotwicz(e, przed, hs) {
    const b = K.pudelko(this.bryla(e)); if (b.min[0] === Infinity) return;
    const sr = x => x.min.map((v, i) => (v + x.max[i]) / 2), s0 = sr(przed.b), s1 = sr(b), wziete = new Set();
    const gniazda = this.zaczepy(e).filter(z => z.rola === 'gniazdo' && !z.poza), lista = przed.lista.filter(k => this.el(k.d.id) === k.d && k.d.rodzic === e.id);
    const klucz = (d, zid) => zid + '|' + (d.typ === 'os' ? 'os' : d.strona || 0), moje = new Set(lista.map(k => k.d.id));
    // otwory zajęte przez części, których tu nie przestawiamy (np. takie, które już wcześniej straciły miejsce)
    for (const d of this.dzieci(e.id)) if (!moje.has(d.id) && !(this.czesc(d).lacznik && d.typ !== 'os')) wziete.add(klucz(d, d.zaczepRodzica));
    const mozliwe = lista.map(k => {
      const d = k.d, out = [];
      const cel = k.p.map((v, i) => v + (Math.abs(k.c[i] - s0[i]) <= M / 2 + 0.5 ? s1[i] - s0[i] : k.c[i] < s0[i] ? b.min[i] - przed.b.min[i] : b.max[i] - przed.b.max[i]));
      for (const z of gniazda) {
        if (z.typ !== k.z.typ || !!z.przelotowy !== !!k.z.przelotowy) continue;
        const s = d.typ === 'os' ? z : styk(z, d.strona); if (s.n.some((v, i) => Math.abs(v - k.n[i]) > 0.01)) continue;
        // a: jak daleko od miejsca wynikającego z krawędzi; c: jak daleko środek części od środka rodzica (rozstrzyga remisy)
        out.push({ z, a: Math.hypot(...s.p.map((v, i) => v - cel[i])), c: Math.hypot(...s.p.map((v, i) => k.c[i] + v - k.p[i] - s1[i])) });
      }
      return out;
    });
    // najpierw części, które mają najbliżej do swojego miejsca; część bez wolnego otworu zostaje przy starym (z ostrzeżeniem)
    const czeka = new Set(lista.map((k, i) => i));
    while (czeka.size) {
      let naj = null;
      for (const i of czeka) for (const o of mozliwe[i]) {
        if (wziete.has(klucz(lista[i].d, o.z.id))) continue;
        if (!naj || o.a < naj.o.a - 0.5 || (o.a < naj.o.a + 0.5 && o.c < naj.o.c - 0.5)) naj = { i, o };
      }
      if (!naj) { for (const i of czeka) lista[i].d.zaczepRodzica = lista[i].z.id; break; }
      czeka.delete(naj.i); wziete.add(klucz(lista[naj.i].d, naj.o.z.id)); lista[naj.i].d.zaczepRodzica = naj.o.z.id;
    }
    this.zmiana();
    for (const k of lista) if (k.d.typ === 'os') this.dopasujOs(k.d, hs.has(k.d.id) ? hs.get(k.d.id) : k.h);
  }
  ustawParametr(el, id, v) {
    const p = this.czesc(el).parametry.find(x => x.id === id); if (!p) return;
    const zmienione = [el, el.para != null && this.el(el.para)].filter(Boolean);
    // Kotwice pamiętamy od pierwszej zmiany wymiarów: kolejne kroki suwaka liczą się od tamtego stanu, więc powrót
    // suwaka do starej wartości stawia części dokładnie tam, gdzie stały. Pamięć gaśnie, gdy zmieni się coś innego.
    const slad = e => JSON.stringify(this.dzieci(e.id).map(d => [d.id, d.zaczepRodzica, d.strona || 0, d.obrot || 0, d.parametry]));
    const pam = this._kotwice || (this._kotwice = new Map());
    const przed = zmienione.map(e => {
      const w = this.naOsi(e.typ, this.parametry(e)), stara = pam.get(e.id);
      const kot = stara && stara.slad === slad(e) && this.el(e.id) === e ? stara.kot : this.kotwice(e);
      return { e, kot, w, hs: new Map(this.dzieci(e.id).filter(d => d.typ === 'os').map(d => [d.id, this.polOtworu(d)])) };
    });
    // Część na kołkach przypięta własnym otworem: przypięta końcem zostaje przypięta końcem, przypięta w środku kurczy
    // się i rośnie wokół tego samego miejsca (zgłoszenie 3.12.2026: skrócona szprycha wystawała poza koło).
    const srodek = e => { const q = this.pudlo(e); return q ? q.min.map((x, i) => (x + q.max[i]) / 2) : null; };
    const otwor = zmienione.map(e => { if (e.rodzic == null || !this.naKolkach(e)) return null; const l = this.wlasneOtwory(e), i = l.indexOf(e.zaczep); return i < 0 ? null : { e, kon: i === 0 ? 0 : i === l.length - 1 ? 1 : null, c: srodek(e) }; }).filter(Boolean);
    for (const e of zmienione) e.parametry[id] = K.popraw(p, v);
    this.zmiana();
    for (const { e, kon, c } of otwor) {
      const l = this.wlasneOtwory(e); if (!l.length) continue;
      let naj = kon === 0 ? l[0] : kon === 1 ? l[l.length - 1] : null;
      if (naj == null) { let d0 = Infinity; for (const zid of l) { e.zaczep = zid; this.zmiana(); const s = srodek(e), d = s && c ? Math.hypot(...s.map((x, i) => x - c[i])) : Infinity; if (d < d0) { d0 = d; naj = zid; } } }
      if (naj && e.zaczep !== naj) e.zaczep = naj;
      this.zmiana();
    }
    for (const { e, kot, w, hs } of przed) {
      if (kot) this.zakotwicz(e, kot, hs);
      // część na osi, która zmieniła szerokość, rośnie na zewnątrz (jej bok od strony środka osi zostaje w miejscu)
      const r = e.rodzic != null && this.el(e.rodzic), k = r && r.typ === 'os' && /^poz:(-?\d+)$/.exec(e.zaczepRodzica || '');
      if (k) { const w1 = this.naOsi(e.typ, this.parametry(e)); if (w1 !== w) { if (+k[1]) e.zaczepRodzica = 'poz:' + (+k[1] + Math.sign(+k[1]) * (w1 - w)); this.dlugoscOsi(r); } }
    }
    this.zmiana();
    // kołki od nowa: tej części i części, które na niej stoją (po zmianie wymiarów otwory wypadają gdzie indziej)
    for (const e of zmienione) for (const x of [e, ...this.dzieci(e.id)]) if (this.el(x.id) && this.naKolkach(x)) this.kolki(x);
    for (const { e, kot } of przed) if (kot) pam.set(e.id, { kot, slad: slad(e) }); else pam.delete(e.id);
  }
  /* ---------- zamiana części na inną w tym samym miejscu ---------- */
  // Części, na które można zamienić element: z tej samej kategorii półki, przypinane tak samo (ten sam rodzaj zaczepu
  // mocowania, tak samo nasadzane na oś albo nie, tak samo parami).
  zamienniki(e) {
    const c = this.czesc(e); if (!c || c.lacznik || e.rodzic == null) return [];
    const kat = (this.kat.kategorie || []).find(k => k.czesci.includes(e.typ)); if (!kat) return [];
    const typM = x => { try { const d = K.domyslne(x), z = K.zaczep(this.kat, x, d, K.mocowanie(this.kat, x, d)[0]); return z ? z.typ : null; } catch (err) { return null; } };
    const moj = typM(c);
    return kat.czesci.filter(t => { const x = this.kat.czesci[t]; return x && t !== e.typ && typM(x) === moj && (x.naOsi !== undefined) === (c.naOsi !== undefined) && !!x.parami === !!c.parami; });
  }
  // Zamienia element (i jego parę) na część innego typu. Wymiary o tych samych nazwach przechodzą, reszta jest domyślna;
  // to, co było do elementu przypięte, zostaje — jeśli nowa część nie ma takiego miejsca, program ostrzeże.
  zamien(e, typ) {
    if (!this.zamienniki(e).includes(typ)) return false;
    const c = this.kat.czesci[typ];
    for (const x of [e, e.para != null && this.el(e.para)].filter(Boolean)) {
      const w0 = this.naOsi(x.typ, this.parametry(x)), stare = x.parametry;
      x.typ = typ; x.parametry = this.poprawione(c, Object.fromEntries(c.parametry.filter(p => Object.hasOwn(stare, p.id)).map(p => [p.id, stare[p.id]])));
      x.zaczep = K.mocowanie(this.kat, c, x.parametry)[0]; delete x.luz;
      // część na osi innej szerokości odsuwa się na zewnątrz, jak przy zmianie szerokości
      const r = x.rodzic != null && this.el(x.rodzic), k = r && r.typ === 'os' && /^poz:(-?\d+)$/.exec(x.zaczepRodzica || '');
      if (k) { const w1 = this.naOsi(typ, x.parametry); if (w1 !== w0) { if (+k[1]) x.zaczepRodzica = 'poz:' + (+k[1] + Math.sign(+k[1]) * Math.round(w1 - w0)); this.dlugoscOsi(r); } }
    }
    this.zmiana();
    for (const x of [e, e.para != null && this.el(e.para)].filter(Boolean)) { if (this.naKolkach(x)) this.kolki(x); for (const d of this.dzieci(x.id)) if (this.naKolkach(d)) this.kolki(d); }
    return true;
  }

  /* ---------- spięcia: dwa otwory różnych części połączone kołkiem bez tarcia (pętle z dźwigni) ---------- */
  stykZaczepu(z, strona) { return styk(z, strona); }
  // wolne otwory elementu, którymi można go spiąć: [{ el, z, strona, p, n }] (w świecie)
  otworyDoSpiecia(e) {
    if (this.czesc(e).lacznik) return [];
    const spiete = new Set(this.spiecia.flatMap(s => [s.a + '|' + s.za + '|' + (s.sa || 0), s.b + '|' + s.zb + '|' + (s.sb || 0)]));
    // zajęty jest otwór, w którym coś siedzi (oś, kołek, część) i ten, którym część sama jest przypięta
    const siedzi = (z, st) => this.elementy.some(x => x.rodzic === e.id && x.spina == null && x.zaczepRodzica === z.id && (!x.strona || !st || x.strona === st));
    // otwór, którym część sama jest przypięta, jest zajęty tylko od strony rodzica (−1); druga strona jest wolna
    return this.styki(e).filter(k => !(k.z.id === e.zaczep && (!k.strona || k.strona === -1)) && !siedzi(k.z, k.strona) && !spiete.has(e.id + '|' + k.z.id + '|' + (k.strona || 0))).map(k => ({ el: e, ...k }));
  }
  // otwory innych części, z którymi można spiąć element e
  celeSpiecia(e) { return this.elementy.filter(x => x.id !== e.id && !this.czesc(x).lacznik).flatMap(x => this.otworyDoSpiecia(x)); }
  spnij(a, b) {
    if (!a || !b || a.el.id === b.el.id || this.el(a.el.id) !== a.el || this.el(b.el.id) !== b.el) return null;
    const s = { id: this.nast++, a: a.el.id, za: a.z.id, sa: a.strona || 0, b: b.el.id, zb: b.z.id, sb: b.strona || 0 };
    this.spiecia.push(s);
    // kołek spięcia jest zwykłym elementem (widać go, liczy się do kupienia); siedzi w otworze drugiej części
    this.nowy('kolek-bez-tarcia', { rodzic: b.el.id, zaczep: 'srodek', zaczepRodzica: b.z.id, ...(b.strona ? { strona: b.strona } : {}), spina: s.id });
    this.zmiana(); return s;
  }
  rozepnij(id) { const n = this.spiecia.length; this.spiecia = this.spiecia.filter(s => s.id !== id); this.sprzatnijKolki(); return this.spiecia.length !== n; }
  sprzatnijKolki() { const sa = new Set(this.spiecia.map(s => s.id)); this.elementy = this.elementy.filter(e => e.spina == null || sa.has(e.spina)); this.zmiana(); }
  spieciaElementu(id) { return this.spiecia.filter(s => s.a === id || s.b === id); }
  // usuwa element z wszystkim, co na nim siedzi, z jego kołkami i z osią (dodaną razem z kołami), na której nic nie zostało
  usun(id) {
    const out = new Set([id]); let ile = -1;
    while (ile !== out.size) {
      ile = out.size;
      for (const e of this.elementy) if ((e.rodzic != null && out.has(e.rodzic)) || (e.nalezy != null && out.has(e.nalezy))) out.add(e.id);
      for (const e of this.elementy) if (e.typ === 'os' && e.auto && !out.has(e.id) && this.dzieci(e.id).every(d => out.has(d.id))) out.add(e.id);
    }
    for (const e of this.elementy) if (e.spina != null && out.has(e.id)) this.spiecia = this.spiecia.filter(s => s.id !== e.spina);   // usunięty kołek spięcia
    this.elementy = this.elementy.filter(e => !out.has(e.id));
    this.spiecia = this.spiecia.filter(s => !out.has(s.a) && !out.has(s.b));
    this.pasy = this.pasy.filter(p => !out.has(p.a) && !(p.b != null && out.has(p.b)));   // łańcuch, gumka, lina znikają z częścią
    { const sa = new Set(this.spiecia.map(s => s.id)); this.elementy = this.elementy.filter(e => e.spina == null || sa.has(e.spina)); }
    for (const e of this.elementy) if (e.para != null && out.has(e.para)) delete e.para;
    this.zmiana(); return out;
  }

  /* ---------- plik ---------- */
  doPliku() {
    // przepisy części spoza programu (od Claude'a) jadą razem z modelem, żeby plik otwierał się na każdym komputerze
    const wlasne = [...new Set(this.elementy.map(e => e.typ))].map(t => this.kat.czesci[t]).filter(c => c && c.pochodzenie === 'claude');
    const plik = { format: FORMAT, wersja: WERSJA, elementy: this.elementy.map(e => { const o = { ...e, parametry: { ...e.parametry } }; for (const k of ['para', 'nalezy']) if (o[k] == null) delete o[k]; if (!o.suw) delete o.suw; return o; }), polaczenia: this.spiecia.map(s => ({ ...s })), ...(wlasne.length ? { czesci: wlasne } : {}) };
    if (this.pasy.length) plik.pasy = this.pasy.map(p => ({ ...p }));
    if (this.naped) plik.naped = { silnik: [...this.naped.silnik], reka: [...this.naped.reka], schowek: this.naped.schowek.map(e => ({ ...e, parametry: { ...e.parametry } })), spiecia: this.naped.spiecia.map(x => ({ ...x })), ...(this.naped.pasy && this.naped.pasy.length ? { pasy: this.naped.pasy.map(p => ({ ...p })) } : {}) };
    return plik;
  }
  // { ok, pominiete } — elementy nieznanego typu pomijamy, ale resztę wczytujemy
  zPliku(d) {
    if (!d || d.format !== FORMAT || !Array.isArray(d.elementy)) throw new Error('to nie jest model Klocków');
    if (d.wersja > WERSJA) throw new Error('model z nowszej wersji programu');
    const ids = new Set(), el = [];
    let pominiete = 0;
    let zajete = null;   // przy schowku napędu: identyfikatory spięć modelu też są zajęte
    const czytaj = x => {
      if (!x || !Number.isInteger(x.id) || x.id < 1 || x.id > 1e9 || ids.has(x.id) || (zajete && zajete.has(x.id)) || !this.czesc(x)) return null;
      ids.add(x.id);
      const e = { id: x.id, typ: x.typ, parametry: {}, rodzic: Number.isInteger(x.rodzic) ? x.rodzic : null, zaczep: x.zaczep == null ? null : String(x.zaczep),
        zaczepRodzica: x.zaczepRodzica == null ? null : String(x.zaczepRodzica), obrot: ((Math.round(+x.obrot) || 0) % 4 + 4) % 4, lustro: !!x.lustro, kat: Number.isFinite(+x.kat) ? +x.kat : 0 };
      for (const p of this.czesc(e).parametry) e.parametry[p.id] = K.popraw(p, x.parametry && x.parametry[p.id]);
      if (Number.isInteger(x.para)) e.para = x.para;
      if (Number.isInteger(x.nalezy)) e.nalezy = x.nalezy;
      if (x.strona === 1 || x.strona === -1) e.strona = x.strona;
      if (x.auto === true && e.typ === 'os') e.auto = true;
      if (typeof x.luz === 'boolean') e.luz = x.luz;
      if (Number.isInteger(x.spina) && e.typ === 'kolek-bez-tarcia') e.spina = x.spina;
      if (Number.isFinite(x.suw) && x.suw) e.suw = Math.max(-2000, Math.min(2000, x.suw));
      return e;
    };
    for (const x of d.elementy) { const e = czytaj(x); if (e) el.push(e); else pominiete++; }
    // kołek części, której nie udało się wczytać, nie zostaje sierotą
    const zywe = el.filter(e => !(e.nalezy != null && !ids.has(e.nalezy) && e.typ !== 'os')); for (const e of el) if (!zywe.includes(e)) { ids.delete(e.id); pominiete++; }
    for (const e of zywe) { if (e.para != null && !ids.has(e.para)) delete e.para; if (e.nalezy != null && !ids.has(e.nalezy)) delete e.nalezy; }
    this.elementy = zywe;
    // spięcia: tylko między istniejącymi częściami i ich otworami
    this.spiecia = []; const sid = new Set(ids);
    for (const x of Array.isArray(d.polaczenia) ? d.polaczenia.slice(0, 500) : []) {
      if (!x || !Number.isInteger(x.id) || x.id < 1 || x.id > 1e9 || sid.has(x.id) || x.a === x.b) continue;
      const a = this.el(x.a), b = this.el(x.b); if (!a || !b || this.czesc(a).lacznik || this.czesc(b).lacznik) continue;
      const za = this.zaczep(a, String(x.za)), zb = this.zaczep(b, String(x.zb)); if (!za || !zb || za.typ !== 'okragly' || zb.typ !== 'okragly') continue;
      const st = v => (v === 1 || v === -1 ? v : 0);
      sid.add(x.id); this.spiecia.push({ id: x.id, a: a.id, za: String(x.za), sa: st(x.sa), b: b.id, zb: String(x.zb), sb: st(x.sb) });
    }
    this.sprzatnijKolki();
    // pasy (wersja 4): łańcuch, gumka, lina — tylko między istniejącymi częściami, które mogą je nosić
    this.pasy = []; this.pasy = this.czytajPasy(d.pasy, id => this.el(id), sid);
    // napęd ręczny i silnikowy (wersja 3): identyfikatory części obu napędów i ten, który jest teraz zdjęty.
    // Schowek sprawdzamy tak samo jak model: części znane, bez powtórzonych identyfikatorów, bez sierot, spięcia tylko
    // między istniejącymi (w modelu albo w schowku) częściami i ich okrągłymi otworami.
    this.naped = null;
    if (d.naped && typeof d.naped === 'object') {
      const lista = v => (Array.isArray(v) ? v.filter(Number.isInteger).slice(0, 400) : []);
      zajete = sid; let schowek = [];
      for (const x of Array.isArray(d.naped.schowek) ? d.naped.schowek.slice(0, 400) : []) { const e = czytaj(x); if (e) schowek.push(e); }
      const jest = id => !!this.el(id) || schowek.some(e => e.id === id);
      let zmiana = true; while (zmiana) { zmiana = false; for (const e of schowek.slice()) if ((e.rodzic != null && !jest(e.rodzic)) || (e.nalezy != null && !jest(e.nalezy))) { schowek = schowek.filter(x => x !== e); zmiana = true; } }
      for (const e of schowek) if (e.para != null && !jest(e.para)) delete e.para;
      const elS = id => this.el(id) || schowek.find(e => e.id === id), sp = [];
      for (const x of Array.isArray(d.naped.spiecia) ? d.naped.spiecia.slice(0, 100) : []) {
        if (!x || !Number.isInteger(x.id) || x.id < 1 || x.id > 1e9 || sid.has(x.id) || x.a === x.b) continue;
        const a = elS(x.a), b = elS(x.b); if (!a || !b || this.czesc(a).lacznik || this.czesc(b).lacznik) continue;
        const za = this.zaczep(a, String(x.za)), zb = this.zaczep(b, String(x.zb)); if (!za || !zb || za.typ !== 'okragly' || zb.typ !== 'okragly') continue;
        const st = v => (v === 1 || v === -1 ? v : 0); sid.add(x.id); sp.push({ id: x.id, a: a.id, za: String(x.za), sa: st(x.sa), b: b.id, zb: String(x.zb), sb: st(x.sb) });
      }
      for (const e of schowek) { sid.add(e.id); if (e.spina != null && !sp.some(x => x.id === e.spina) && !this.spiecia.some(x => x.id === e.spina)) delete e.spina; }
      this.naped = { silnik: lista(d.naped.silnik), reka: lista(d.naped.reka), schowek, spiecia: sp, pasy: this.czytajPasy(d.naped.pasy, elS, sid) };
    }
    { const zyja = new Set(this.elementy.map(e => e.id)); for (const e of this.elementy) { if (e.para != null && !zyja.has(e.para)) delete e.para; if (e.nalezy != null && !zyja.has(e.nalezy)) delete e.nalezy; } }
    this.nast = Math.max(0, ...sid) + 1; this.zmiana();
    return { pominiete };
  }
}

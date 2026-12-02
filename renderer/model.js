// Model: lista elementów. Każdy element (poza pierwszym) jest przypięty swoim zaczepem do zaczepu rodzica, więc jego
// położenie zawsze wynika z rodzica — w pliku nie ma liczb bezwzględnych. Kołki i osie są zwykłymi elementami.
// Program ostrzega (ostrzezenia), ale niczego nie blokuje.
import * as K from './katalog.js';
import { JEDN, razy, przesun, obrot, zWektoraNaWektor, punkt, kierunek } from './macierze.js';

export const FORMAT = 'klocki', WERSJA = 1;
const M = 20;

// łączniki LEGO (kupione albo drukowane) opisuje program, a nie przepis z katalogu
const LACZNIKI = {
  os: { id: 'os', nazwa: 'Oś', lacznik: true, parametry: [{ id: 'dlugosc', nazwa: 'Długość', typ: 'moduly', min: 2, max: 32, domyslnie: 4 }] },
  'kolek-tarcie': { id: 'kolek-tarcie', nazwa: 'Kołek z tarciem', lacznik: true, parametry: [] },
  'kolek-bez-tarcia': { id: 'kolek-bez-tarcia', nazwa: 'Kołek bez tarcia', lacznik: true, parametry: [] },
};
function zaczepyLacznika(typ, par) {
  if (typ === 'os') {
    const L = par.dlugosc, o = [];
    for (let k = 0; k <= 2 * L; k++) o.push({ id: 'poz:' + k, grupa: 'poz', typ: 'os', rola: 'gniazdo', p: [0, k * M / 2 - L * M / 2, 0], n: [0, 1, 0], przelotowy: false, dlugosc: 0, poza: false });
    return o;
  }
  return [{ id: 'srodek', grupa: 'srodek', typ: 'kolek', rola: 'podstawa', p: [0, 0, 0], n: [0, 0, 1], przelotowy: false, dlugosc: 0, poza: false }];
}

export class Model {
  constructor(kat) { this.kat = kat; this.elementy = []; this.nast = 1; this._uklad = null; }

  czesc(el) { const t = el && el.typ; return typeof t !== 'string' ? null : Object.hasOwn(this.kat.czesci, t) ? this.kat.czesci[t] : Object.hasOwn(LACZNIKI, t) ? LACZNIKI[t] : null; }
  parametry(el) { const c = this.czesc(el), o = {}; for (const p of c.parametry) o[p.id] = K.popraw(p, el.parametry[p.id]); return o; }
  zaczepy(el) {
    const c = this.czesc(el);
    return c.lacznik ? zaczepyLacznika(el.typ, this.parametry(el)) : K.zaczepy(this.kat, c, this.parametry(el));
  }
  zaczep(el, id) {
    const c = this.czesc(el);
    if (c.lacznik) { const z = zaczepyLacznika(el.typ, this.parametry(el)).find(x => x.id === id); if (z) return z;
      const k = /^poz:(-?\d+)$/.exec(id); if (el.typ === 'os' && k) { const L = this.parametry(el).dlugosc; return { id, grupa: 'poz', typ: 'os', rola: 'gniazdo', p: [0, +k[1] * M / 2 - L * M / 2, 0], n: [0, 1, 0], poza: true }; }
      return null; }
    return K.zaczep(this.kat, c, this.parametry(el), id);
  }
  mocowanie(el) { const c = this.czesc(el); return c.lacznik ? [el.typ === 'os' ? 'poz:' + this.parametry(el).dlugosc : 'srodek'] : K.mocowanie(this.kat, c, this.parametry(el)); }
  bryla(el) { const c = this.czesc(el); return c.lacznik ? [] : K.bryla(this.kat, c, this.parametry(el)); }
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
  zmiana() { this._uklad = null; }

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
      const rm = wSwiecie(r.id, stos).m, pz = this.zaczep(r, e.zaczepRodzica), cz = this.zaczep(e, e.zaczep);
      if (!pz || !cz) { o.m = rm; o.ostrzezenia.push('Ten element stracił miejsce, do którego był przypięty.'); return o; }
      if (pz.poza) o.ostrzezenia.push('Miejsca, do którego przypięto ten element, już nie ma — zmieniły się wymiary rodzica.');
      const pr = K.para(this.kat, cz.typ, pz.typ), wsp = pr && pr.ustawienie === 'wspolosiowo';
      if (!pr) o.ostrzezenia.push('Te dwa otwory do siebie nie pasują.');
      // lustro: element nasadzony na oś drugą stroną (np. lewe koło — felgą na zewnątrz)
      const cel = wsp && !e.lustro ? pz.n : pz.n.map(v => -v);
      o.m = razy(rm, przesun(...pz.p), obrot(pz.n, (e.obrot || 0) * 90 + (e.kat || 0)), zWektoraNaWektor(cz.n, cel), przesun(...cz.p.map(v => -v)));
      return o;
    };
    for (const e of this.elementy) wSwiecie(e.id);
    // pozostałe zaczepy mocowania (np. drugi kołek) muszą trafić w otwór rodzica
    for (const e of this.elementy) {
      const r = e.rodzic != null && this.el(e.rodzic), mc = this.mocowanie(e); if (!r || mc.length < 2) continue;
      const wolne = this.zaczepy(r).map(z => punkt(u.get(r.id).m, z.p));
      for (const id of mc.slice(1)) {
        const z = this.zaczep(e, id); if (!z) continue;
        const q = punkt(u.get(e.id).m, z.p);
        if (!wolne.some(w => Math.hypot(w[0] - q[0], w[1] - q[1], w[2] - q[2]) < 0.5)) { u.get(e.id).ostrzezenia.push('Drugi kołek nie trafia w otwór.'); break; }
      }
    }
    // ostrzeżenie łącznika (osi, kołka) widać na części, którą się wybiera
    for (const e of this.elementy) {
      const r = e.rodzic != null && this.el(e.rodzic), o = u.get(e.id).ostrzezenia;
      if (r && this.czesc(r).lacznik) for (const t of u.get(r.id).ostrzezenia) if (!o.includes(t)) o.push(t);
      if (e.nalezy != null && this.el(e.nalezy)) { const w = u.get(e.nalezy).ostrzezenia; for (const t of o) if (!w.includes(t)) w.push(t); }
    }
    this._uklad = u; return u;
  }
  // zaczep w świecie: punkt i kierunek
  wSwiecie(el, z) { const m = this.uklad().get(el.id).m; return { p: punkt(m, z.p), n: kierunek(m, z.n) }; }

  /* ---------- wolne miejsca ---------- */
  // zajęte: z czymś przypiętym albo zasłonięte podstawą innej części (np. otwory pod kadłubem postawionym na kadłubie)
  zajete() {
    const s = new Set(), u = this.uklad(), pudla = [];
    for (const e of this.elementy) if (e.rodzic != null) s.add(e.rodzic + '|' + e.zaczepRodzica);
    for (const e of this.elementy) if (!this.czesc(e).lacznik) for (const b of this.pudla(e)) pudla.push([e.id, b]);
    for (const e of this.elementy) {
      if (this.czesc(e).lacznik) continue;
      for (const z of this.zaczepy(e)) {
        if (z.rola !== 'gniazdo' || z.przelotowy) continue;
        // punkt tuż nad otworem (3 jednostki = 1,2 mm): czy siedzi w bryle innej części
        const m = u.get(e.id).m, q = punkt(m, [z.p[0] + 3 * z.n[0], z.p[1] + 3 * z.n[1], z.p[2] + 3 * z.n[2]]);
        if (pudla.some(([id, b]) => id !== e.id && [0, 1, 2].every(i => q[i] > b.min[i] && q[i] < b.max[i]))) s.add(e.id + '|' + z.id);
      }
    }
    return s;
  }
  // miejsca, w które pasuje część danego typu: [{ el, z }]
  miejsca(typ, bez) {
    const zaj = this.zajete(), out = [];
    // koło przychodzi z osią: szukamy otworów przelotowych, w które wchodzi oś
    const pasuje = typ === 'kolo' ? z => z.przelotowy && K.para(this.kat, 'os', z.typ)
      : z => { const c = this.kat.czesci[typ], mz = c && K.zaczep(this.kat, c, K.domyslne(c), K.mocowanie(this.kat, c, K.domyslne(c))[0]); return mz && !z.przelotowy && K.para(this.kat, mz.typ, z.typ); };
    for (const e of this.elementy) {
      if (this.czesc(e).lacznik || (bez && bez.has(e.id))) continue;
      for (const z of this.zaczepy(e)) if (z.rola === 'gniazdo' && !z.poza && !zaj.has(e.id + '|' + z.id) && pasuje(z)) out.push({ el: e, z });
    }
    return out;
  }

  /* ---------- zmiany ---------- */
  nowy(typ, o = {}) {
    const c = this.czesc({ typ }), e = { id: this.nast++, typ, parametry: K.domyslne(c), rodzic: null, zaczep: null, zaczepRodzica: null, obrot: 0, lustro: false, kat: 0, ...o };
    this.elementy.push(e); this.zmiana(); return e;
  }
  // część przypięta do miejsca (albo pierwsza, gdy model jest pusty); par: parametry inne niż domyślne (powielanie)
  dodaj(typ, miejsce, par) {
    if (typ === 'kolo') { if (!miejsce) throw new Error('koła przypina się do otworu na oś'); return this.dodajKola(miejsce.el, miejsce.z.id, par); }
    const c = this.kat.czesci[typ], o = par ? { parametry: { ...K.domyslne(c), ...par } } : {};
    if (!miejsce) return this.nowy(typ, o);
    const e = this.nowy(typ, { ...o, rodzic: miejsce.el.id, zaczepRodzica: miejsce.z.id });
    e.zaczep = this.mocowanie(e)[0]; this.zmiana();
    this.kolki(e);
    return e;
  }
  // kołki elementu od nowa: po jednym w każdy otwór rodzica, w który trafia zaczep mocowania
  kolki(e) {
    this.elementy = this.elementy.filter(x => !(x.nalezy === e.id && this.czesc(x).lacznik && x.typ !== 'os')); this.zmiana();
    const r = e.rodzic != null && this.el(e.rodzic); if (!r || this.czesc(e).lacznik) return;
    const mc = this.mocowanie(e), cz = this.zaczep(e, mc[0]); if (!cz || cz.typ !== 'okragly') return;
    const mr = this.uklad().get(r.id).m, me = this.uklad().get(e.id).m, otw = this.zaczepy(r), typ = this.czesc(e).kolek === 'kolek-bez-tarcia' ? 'kolek-bez-tarcia' : 'kolek-tarcie';
    for (const id of mc) {
      const z = this.zaczep(e, id); if (!z) continue;
      const q = punkt(me, z.p), t = otw.find(o => { const w = punkt(mr, o.p); return o.rola === 'gniazdo' && Math.hypot(w[0] - q[0], w[1] - q[1], w[2] - q[2]) < 0.5; });
      if (t) this.nowy(typ, { rodzic: r.id, zaczep: 'srodek', zaczepRodzica: t.id, nalezy: e.id });
    }
  }
  // czy element siedzi na kołkach (wtedy można go obracać co 90° i odbijać)
  naKolkach(e) { const z = e.rodzic != null && e.zaczep && this.zaczep(e, e.zaczep); return !!z && z.typ === 'okragly' && !this.czesc(e).lacznik; }
  obroc(e) { if (!this.naKolkach(e)) return false; e.obrot = ((e.obrot || 0) + 1) % 4; this.zmiana(); this.kolki(e); return true; }
  // element, który naprawdę zmienia miejsce: dla koła jest nim jego oś
  nosnik(e) { const r = e.rodzic != null && this.el(e.rodzic); return r && r.typ === 'os' ? r : e; }
  // wszystko, co siedzi na elemencie (z nim samym)
  galaz(id) {
    const out = new Set([id]); let ile = 0;
    while (ile !== out.size) { ile = out.size; for (const e of this.elementy) if ((e.rodzic != null && out.has(e.rodzic)) || (e.nalezy != null && out.has(e.nalezy))) out.add(e.id); }
    return out;
  }
  przenies(e, miejsce) {
    const n = this.nosnik(e);
    if (this.galaz(n.id).has(miejsce.el.id)) return false;
    n.rodzic = miejsce.el.id; n.zaczepRodzica = miejsce.z.id; this.zmiana();
    if (n === e) this.kolki(e);
    return true;
  }
  // Lustro: taka sama część po drugiej stronie rodzica (odbicie względem jego płaszczyzny XZ). Oddaje nowy element,
  // null, gdy część stoi na środku, albo false, gdy po drugiej stronie nie ma wolnego otworu.
  lustro(e) {
    const n = this.nosnik(e), r = n.rodzic != null && this.el(n.rodzic); if (!r) return false;
    const z = this.zaczep(r, n.zaczepRodzica); if (!z) return false;
    if (n.typ === 'os') return null;   // para kół już jest po obu stronach
    if (Math.abs(z.p[1]) < 0.5 && (n.obrot || 0) % 2 === 0) return null;
    const zaj = this.zajete(), cel = this.zaczepy(r).find(o => o.rola === 'gniazdo' && o.typ === z.typ && Math.abs(o.p[0] - z.p[0]) < 0.5 && Math.abs(o.p[1] + z.p[1]) < 0.5 && Math.abs(o.p[2] - z.p[2]) < 0.5 && o.n.every((v, i) => Math.abs(v - (i === 1 ? -z.n[1] : z.n[i])) < 0.5));
    if (!cel || zaj.has(r.id + '|' + cel.id)) return false;
    const k = this.nowy(e.typ, { parametry: { ...e.parametry }, rodzic: r.id, zaczep: e.zaczep, zaczepRodzica: cel.id, obrot: (4 - (e.obrot || 0)) % 4 });
    this.kolki(k);
    if (e.para == null) { e.para = k.id; k.para = e.id; }
    return k;
  }
  // para kół na osi przez otwór przelotowy rodzica
  dodajKola(r, zid, par) {
    const z = this.zaczep(r, zid), kolo = this.kat.czesci.kolo, pk = { ...K.domyslne(kolo), ...(par || {}) }, s = pk.szer;
    const szer = Math.round(((z && z.dlugosc) || 0) / M + 0.1);   // przelot w modułach (dlugosc to wymiar minus luz)
    const dl = this.kat.polaczenia.laczniki.os.dlugosci, L = dl.find(x => x >= szer + 2 * s) || dl[dl.length - 1];
    const os = this.nowy('os', { parametry: { dlugosc: L }, rodzic: r.id, zaczep: 'poz:' + L, zaczepRodzica: zid });
    const a = this.nowy('kolo', { parametry: { ...pk }, rodzic: os.id, zaczep: 'piasta', zaczepRodzica: 'poz:' + Math.min(2 * L, L + szer + s) });
    const b = this.nowy('kolo', { parametry: { ...pk }, rodzic: os.id, zaczep: 'piasta', zaczepRodzica: 'poz:' + Math.max(0, L - szer - s), lustro: true });
    a.para = b.id; b.para = a.id;
    return a;
  }
  ustawParametr(el, id, v) {
    const p = this.czesc(el).parametry.find(x => x.id === id); if (!p) return;
    for (const e of [el, el.para != null && this.el(el.para)]) if (e) e.parametry[id] = K.popraw(p, v);
    this.zmiana();
  }
  // usuwa element z wszystkim, co na nim siedzi, z jego kołkami i z osią, na której nie zostało żadne koło
  usun(id) {
    const out = new Set([id]); let ile = -1;
    while (ile !== out.size) {
      ile = out.size;
      for (const e of this.elementy) if ((e.rodzic != null && out.has(e.rodzic)) || (e.nalezy != null && out.has(e.nalezy))) out.add(e.id);
      for (const e of this.elementy) if (e.typ === 'os' && !out.has(e.id) && this.dzieci(e.id).every(d => out.has(d.id))) out.add(e.id);
    }
    this.elementy = this.elementy.filter(e => !out.has(e.id));
    for (const e of this.elementy) if (e.para != null && out.has(e.para)) delete e.para;
    this.zmiana(); return out;
  }

  /* ---------- plik ---------- */
  doPliku() {
    return { format: FORMAT, wersja: WERSJA, elementy: this.elementy.map(e => { const o = { ...e, parametry: { ...e.parametry } }; for (const k of ['para', 'nalezy']) if (o[k] == null) delete o[k]; return o; }), polaczenia: [] };
  }
  // { ok, pominiete } — elementy nieznanego typu pomijamy, ale resztę wczytujemy
  zPliku(d) {
    if (!d || d.format !== FORMAT || !Array.isArray(d.elementy)) throw new Error('to nie jest model Klocków');
    if (d.wersja > WERSJA) throw new Error('model z nowszej wersji programu');
    const ids = new Set(), el = [];
    let pominiete = 0;
    for (const x of d.elementy) {
      if (!x || !Number.isInteger(x.id) || ids.has(x.id) || !this.czesc(x)) { pominiete++; continue; }
      ids.add(x.id);
      const e = { id: x.id, typ: x.typ, parametry: {}, rodzic: Number.isInteger(x.rodzic) ? x.rodzic : null, zaczep: x.zaczep == null ? null : String(x.zaczep),
        zaczepRodzica: x.zaczepRodzica == null ? null : String(x.zaczepRodzica), obrot: ((Math.round(+x.obrot) || 0) % 4 + 4) % 4, lustro: !!x.lustro, kat: Number.isFinite(+x.kat) ? +x.kat : 0 };
      for (const p of this.czesc(e).parametry) e.parametry[p.id] = K.popraw(p, x.parametry && x.parametry[p.id]);
      if (Number.isInteger(x.para)) e.para = x.para;
      if (Number.isInteger(x.nalezy)) e.nalezy = x.nalezy;
      el.push(e);
    }
    for (const e of el) { if (e.para != null && !ids.has(e.para)) delete e.para; if (e.nalezy != null && !ids.has(e.nalezy)) delete e.nalezy; }
    this.elementy = el; this.nast = Math.max(0, ...el.map(e => e.id)) + 1; this.zmiana();
    return { pominiete };
  }
}

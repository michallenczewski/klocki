// Mechanika: co się rusza i co rusza się razem. Bez fizyki — tylko połączenia.
// Wirnik to element z ruchomym złączem (model.zlacze): oś w okrągłym otworze, część luźno na osi, część na jednym
// kołku bez tarcia (obrót) albo suwak w prowadnicy (przesuw) — razem ze wszystkim, co siedzi na nim sztywno.
// Zazębienia wiążą wirniki stałym przełożeniem: zębatki czołowe na równoległych osiach (rozstaw = połowa sumy zębów
// w milimetrach, moduł 1 jak w LEGO Technic), stożkowe i koronowe pod kątem prostym, ślimak z zębatką, zębatka z listwą.
// Spięcia (model.spiecia) zamykają pętle z dźwigni: po każdym ruchu program szuka takich kątów pozostałych części,
// żeby spięte otwory dalej się pokrywały. Bez okna i three.js — działa też w node (sprawdziany).
import * as K from './katalog.js';
import { JEDN, razy, przesun, obrot as mObrot, punkt, kierunek } from './macierze.js';

const MM = 2.5, RAD = Math.PI / 180;
const skal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const krz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const odj = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dod = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dl = a => Math.hypot(a[0], a[1], a[2]);
const jedn = a => { const d = dl(a) || 1; return a.map(v => v / d); };
// wektor v obrócony wokół osi a (jednostkowej) o kąt f (radiany)
function obroc(v, a, f) { const c = Math.cos(f), s = Math.sin(f), k = krz(a, v), d = skal(a, v) * (1 - c); return [v[0] * c + k[0] * s + a[0] * d, v[1] * c + k[1] * s + a[1] * d, v[2] * c + k[2] * s + a[2] * d]; }
const zawin = (x, okres) => { x = ((x % okres) + okres) % okres; return x > okres / 2 ? x - okres : x; };
const CZOLOWE = new Set(['czolowa', 'podwojna']), STOZKOWE = new Set(['stozkowa', 'podwojna', 'koronowa']);
// odległość środka zębatki od osi drugiej zębatki przy zazębieniu pod kątem prostym: (zęby drugiej + 4) / 2 mm
// (12 zębów — 1 moduł, 20 — 1,5, 28 — 2, 36 — 2,5)
const STOZEK = z => (z + 4) / 2 * MM;
const PROMIEN_SLIMAKA = 4 * MM;

export class Mechanika {
  constructor(model) { this.model = model; this.wirniki = new Map(); this.zazebienia = []; this.konflikty = []; this.petle = []; }

  // Buduje wirniki, zazębienia i pętle z modelu; ustawia zębatki ząb w lukę i domyka spięcia (zmienia kąty).
  // Oddaje true, gdy zmienił kąty.
  przelicz() {
    const m = this.model, u = m.uklad();
    this.wirniki = new Map(); this.zazebienia = []; this.konflikty = []; this.petle = []; this._z = new Map();
    const zl = e => { if (!this._z.has(e.id)) this._z.set(e.id, m.zlacze(e)); return this._z.get(e.id); };
    const ruchomy = e => { const z = e.rodzic != null && m.el(e.rodzic) && zl(e); return z && z.swoboda !== 'sztywno' ? z : null; };
    for (const e of m.elementy) {
      const z = ruchomy(e); if (!z) continue;
      const rm = u.get(e.rodzic).m, w = { id: e.id, el: e, z, rodzaj: z.swoboda, os: jedn(kierunek(rm, z.n)), p: punkt(razy(rm, z.A), [0, 0, 0]), luzny: e.typ !== 'os', kola: [], k: 1, grupa: e.id, zespol: e.id };
      w.czlonkowie = [];
      this.wirniki.set(e.id, w);
    }
    // Do którego wirnika należy element: idziemy w górę do pierwszego ruchomego złącza. Kołek należy do części, którą
    // trzyma; część trzymana „na sztywno” na osi należy do tego, w czym siedzi oś (nie kręci się z osią).
    this._wl = new Map();
    for (const e0 of m.elementy) {
      let e = e0, w = null; const byly = new Set();   // uszkodzony plik może mieć pętlę rodziców
      while (e && !byly.has(e.id)) {
        byly.add(e.id);
        if (this.wirniki.has(e.id)) { w = this.wirniki.get(e.id); break; }
        if (m.czesc(e).lacznik && e.typ !== 'os' && e.nalezy != null && m.el(e.nalezy)) { e = m.el(e.nalezy); continue; }
        const r = e.rodzic != null ? m.el(e.rodzic) : null, z = r && zl(e);
        e = z && z.luzna && r.rodzic != null ? m.el(r.rodzic) : r;
      }
      if (w) { w.czlonkowie.push(e0.id); this._wl.set(e0.id, w); }
    }
    // zębatki, ślimaki i listwy: część z polem „zebatka” albo „listwa” na ruchomym członie
    const kola = [], listwy = [];
    for (const w of this.wirniki.values()) for (const id of w.czlonkowie) {
      const e = m.el(id), c = m.czesc(e); if (!c || c.lacznik) continue;
      const mm = u.get(id).m;
      try {
        if (c.listwa !== undefined && w.rodzaj === 'przesuw') listwy.push({ id, w, m: mm, dl: K.wartosc(m.kat, c, m.parametry(e), c.listwa.dlugosc), wys: K.wartosc(m.kat, c, m.parametry(e), c.listwa.wysokosc) });
        if (c.zebatka === undefined || w.rodzaj !== 'obrot') continue;
        const z = Math.round(K.wartosc(m.kat, c, m.parametry(e), c.zebatka)), rodzaj = c.zazebienie || 'czolowa';
        if (!(z >= 1 && z <= 500)) continue;   // przepis bez zębów: część nie jest zębatką
        // oś zębów to lokalne Y części (zębatka na osi) albo Z (obrotnica leżąca płasko); pierwszy ząb wskazuje t
        const plasko = c.osZebow === 'z', sr = Array.isArray(c.srodekZebow) && c.srodekZebow.length === 3 && c.srodekZebow.every(Number.isFinite) ? c.srodekZebow : [0, 0, 0], k = { id, w, z, rodzaj, c: punkt(mm, sr), t: kierunek(mm, plasko ? [1, 0, 0] : [0, 0, 1]), pol: (m.naOsi(e.typ, m.parametry(e)) || 1) * 10 };
        if (Math.abs(Math.abs(skal(jedn(kierunek(mm, plasko ? [0, 0, 1] : [0, 1, 0])), w.os)) - 1) > 0.01) continue;   // zębatka nie leży na osi swojego wirnika
        w.kola.push(k); kola.push(k);
      } catch (e2) { /* zepsuty przepis: część bez zębów */ }
    }
    const TOL = 1.5;
    for (let i = 0; i < kola.length; i++) for (let j = i + 1; j < kola.length; j++) {
      let A = kola[i], B = kola[j]; if (A.w === B.w) continue;
      const rownolegle = Math.abs(skal(A.w.os, B.w.os)) > 0.999, prostopadle = Math.abs(skal(A.w.os, B.w.os)) < 0.02;
      if (rownolegle && CZOLOWE.has(A.rodzaj) && CZOLOWE.has(B.rodzaj)) {
        const d = odj(B.c, A.c), wzdluz = skal(d, A.w.os), r = odj(d, A.w.os.map(v => v * wzdluz)), odl = dl(r), ma = (A.z + B.z) / 2 * MM;
        if (Math.abs(wzdluz) > 10) continue;                                    // nie leżą w jednej płaszczyźnie
        if (Math.abs(odl - ma) < TOL) this.zazebienia.push({ A, B, rodzaj: 'czolowe', e1: r.map(v => v / odl), C: dod(A.c, r, A.z / (A.z + B.z)), f: A.z / B.z });
        else if (odl < ma - TOL) this.konflikty.push({ rodzaj: 'wchodza', ids: [A.id, B.id] });   // zęby wchodzą w siebie
        continue;
      }
      if (!prostopadle) continue;
      if (A.rodzaj === 'slimak' || B.rodzaj === 'slimak') {
        if (B.rodzaj === 'slimak') [A, B] = [B, A];                              // A to ślimak
        if (B.rodzaj === 'slimak' || !CZOLOWE.has(B.rodzaj)) continue;
        // najbliższy punkt osi ślimaka do środka zębatki; zębatka leży w płaszczyźnie prostopadłej do swojej osi
        const d = odj(B.c, A.c), s = skal(d, A.w.os), Q = dod(A.c, A.w.os, s), r = odj(Q, B.c);
        if (Math.abs(s) > A.pol + 2 || Math.abs(skal(r, B.w.os)) > 6) continue;
        const odl = dl(r), ma = B.z / 2 * MM + PROMIEN_SLIMAKA;
        if (Math.abs(odl - ma) < TOL) { const C = dod(B.c, jedn(r), B.z / 2 * MM); this.zazebienia.push({ A, B, rodzaj: 'slimak', C, f: 1 / B.z, znak: skal(jedn(krz(B.w.os, odj(C, B.c))), A.w.os) > 0 ? 1 : -1 }); }
        else if (odl < ma - TOL) this.konflikty.push({ rodzaj: 'wchodza', ids: [A.id, B.id] });
        continue;
      }
      const stozki = STOZKOWE.has(A.rodzaj) && STOZKOWE.has(B.rodzaj), korona = (A.rodzaj === 'koronowa' && B.rodzaj === 'czolowa') || (B.rodzaj === 'koronowa' && A.rodzaj === 'czolowa');
      if (!stozki && !korona) continue;
      // osie muszą się przecinać; X — punkt przecięcia
      const n = krz(A.w.os, B.w.os), skos = Math.abs(skal(odj(B.c, A.c), jedn(n))); if (skos > 2) continue;
      const d = odj(B.c, A.c), X = dod(A.c, A.w.os, skal(d, A.w.os)), dA = dl(odj(A.c, X)), dB = dl(odj(B.c, X));
      if (Math.abs(dA - STOZEK(B.z)) < TOL + 1 && Math.abs(dB - STOZEK(A.z)) < TOL + 1) this.zazebienia.push({ A, B, rodzaj: 'stozkowe', C: odj(dod(A.c, B.c), X), f: A.z / B.z });
      else if (dA < STOZEK(B.z) - TOL - 1 && dB < STOZEK(A.z) - TOL - 1 && dA > 1 && dB > 1) this.konflikty.push({ rodzaj: 'wchodza', ids: [A.id, B.id] });
    }
    // zębatka z listwą: oś zębatki w poprzek listwy, środek zębatki nad linią zębów na wysokości połowy zębów w mm
    for (const L of listwy) for (const A of kola) {
      if (A.w === L.w || !CZOLOWE.has(A.rodzaj)) continue;
      const x = jedn(kierunek(L.m, [1, 0, 0])), y = jedn(kierunek(L.m, [0, 1, 0])), zz = jedn(kierunek(L.m, [0, 0, 1])), d = odj(A.c, punkt(L.m, [0, 0, 0]));
      if (Math.abs(Math.abs(skal(A.w.os, y)) - 1) > 0.01 || Math.abs(Math.abs(skal(L.w.os, x)) - 1) > 0.01) continue;
      if (Math.abs(skal(d, y)) > 6 || Math.abs(skal(d, x)) > L.dl / 2 + 2) continue;
      const wys = skal(d, zz) - L.wys, ma = A.z / 2 * MM;
      if (Math.abs(wys - ma) < TOL) this.zazebienia.push({ A, B: { id: L.id, w: L.w, z: 0 }, rodzaj: 'listwa', C: dod(A.c, zz, -ma) });
      else if (wys > 0 && wys < ma - TOL) this.konflikty.push({ rodzaj: 'wchodza', ids: [A.id, L.id] });
    }
    // siłownik: oś w wejściu części ze „śrubą” przesuwa suwak w jej prowadnicy
    for (const e of m.elementy) {
      const c = m.czesc(e); if (!c || !c.sruba) continue;
      const dz = m.dzieci(e.id), grupa = id => String(id || '').split(':')[0];
      const os = dz.find(d => d.typ === 'os' && grupa(d.zaczepRodzica) === c.sruba.naped), su = dz.find(d => grupa(d.zaczepRodzica) === c.sruba.tor);
      const wo = os && this.wirniki.get(os.id), ws = su && this.wirniki.get(su.id);
      if (wo && ws && wo.rodzaj === 'obrot' && ws.rodzaj === 'przesuw') this.zazebienia.push({ A: { id: os.id, w: wo, z: 1, c: wo.p }, B: { id: su.id, w: ws, z: 0 }, rodzaj: 'sruba', C: wo.p, q: c.sruba.skok / 360 });
    }
    // łańcuch i gumka (model.pasy): kręcą obie części w tę samą stronę, przełożenie z promieni (zębów albo rowków)
    for (const p of m.pasy || []) {
      if (p.rodzaj === 'lina') continue;
      const a = m.el(p.a), b = m.el(p.b), wa = a && this._wl.get(a.id), wb = b && this._wl.get(b.id);
      if (!wa || !wb || wa === wb || wa.rodzaj !== 'obrot' || wb.rodzaj !== 'obrot') continue;
      const ra = m.promienPasa(a), rb = m.promienPasa(b); if (!(ra > 0 && rb > 0)) continue;
      this.zazebienia.push({ A: { id: a.id, w: wa, z: 0, c: wa.p }, B: { id: b.id, w: wb, z: 0 }, rodzaj: 'pas', C: wa.p, q: (skal(wa.os, wb.os) > 0 ? 1 : -1) * ra / rb, pas: p.id });
    }
    // współczynnik zazębienia: ruch B na jednostkę ruchu A (stopnie albo jednostki długości)
    for (const zz of this.zazebienia) {
      const { A, B, C } = zz, vA = krz(A.w.os, odj(C, A.c));
      if (zz.rodzaj === 'sruba' || zz.rodzaj === 'pas') continue;
      if (zz.rodzaj === 'listwa') zz.q = RAD * skal(vA, B.w.os);
      else if (zz.rodzaj === 'slimak') zz.q = zz.f * zz.znak;
      else zz.q = zz.f * (skal(vA, krz(B.w.os, odj(C, B.c))) >= 0 ? 1 : -1);
    }
    this.zazebienia = this.zazebienia.filter(zz => Number.isFinite(zz.q) && Math.abs(zz.q) > 1e-9);
    // przejście po zazębieniach: przełożenia (k = ruch wirnika na ruch pierwszego w grupie) i ustawienie zębów
    let zmiana = false; const byl = new Set();
    for (const start of this.wirniki.values()) {
      if (byl.has(start.id)) continue;
      byl.add(start.id); start.k = 1; start.grupa = start.id;
      const kolejka = [start];
      while (kolejka.length) {
        const W = kolejka.shift();
        for (const zz of this.zazebienia) {
          const odA = zz.A.w === W; if (!odA && zz.B.w !== W) continue;
          const A = odA ? zz.A : zz.B, B = odA ? zz.B : zz.A, kB = A.w.k * (odA ? zz.q : 1 / zz.q);
          let delta = 0;
          if (zz.rodzaj === 'czolowe') {   // ząb A w punkcie styku ↔ luka B: (π − θB)·zB ≡ π − (−θA)·zA
            const a = A.w.os, e1 = odA ? zz.e1 : zz.e1.map(v => -v), e2 = krz(a, e1), kat = v => Math.atan2(skal(v, e2), skal(v, e1));
            const uA = -kat(A.t) * A.z, chce = Math.PI - (Math.PI - uA) / B.z; delta = zawin(chce - kat(B.t), 2 * Math.PI / B.z);
            if (!byl.has(B.w.id) && Math.abs(delta) > 1e-6) {
              const sAB = skal(B.w.os, a) > 0 ? 1 : -1;
              B.w.el.kat = ((((B.w.el.kat || 0) + sAB * delta / RAD) % 360) + 360) % 360; zmiana = true;
              for (const g of B.w.kola) g.t = obroc(g.t, a, delta);
            }
          }
          else if (zz.rodzaj === 'stozkowe' && A.t && B.t && A.z && B.z) {
            // ząb A skierowany do punktu styku ↔ luka B (zgłoszenie 3.12.2026: zęby stożkowych wchodziły w siebie)
            const X = odj(dod(zz.A.c, zz.B.c), zz.C), dA = jedn(odj(B.c, X)), dB = jedn(odj(A.c, X));
            const kat = (t, os, d) => Math.atan2(skal(t, krz(os, d)), skal(t, d));
            const chce = (Math.PI + kat(A.t, A.w.os, dA) * A.z) / B.z; delta = zawin(chce - kat(B.t, B.w.os, dB), 2 * Math.PI / B.z);
            if (!byl.has(B.w.id) && Math.abs(delta) > 1e-6) {
              B.w.el.kat = ((((B.w.el.kat || 0) + delta / RAD) % 360) + 360) % 360; zmiana = true;
              for (const g of B.w.kola) g.t = obroc(g.t, B.w.os, delta);
            }
          }
          if (!byl.has(B.w.id)) { byl.add(B.w.id); B.w.k = kB; B.w.grupa = start.id; kolejka.push(B.w); }
          else if (Math.abs(B.w.k - kB) > 1e-6 * Math.max(1, Math.abs(kB)) || (zz.rodzaj === 'czolowe' && Math.abs(delta) > 0.25 * 2 * Math.PI / (B.z || 1))) {
            if (!this.konflikty.some(x => x.ids.includes(A.id) && x.ids.includes(B.id))) this.konflikty.push({ rodzaj: 'blokada', ids: [A.id, B.id], grupa: start.id });
          }
        }
      }
    }
    // Koła jadą po tej samej ziemi: wszystkie osie z kołami kręcą się razem, z prędkością odwrotną do średnicy.
    // Łączymy tylko grupy, które nie są już związane zębatkami (żeby jazda niczego nie blokowała).
    const jezdne = [];
    for (const w of this.wirniki.values()) {
      if (w.rodzaj !== 'obrot' || Math.abs(w.os[2]) > 0.1) continue;
      let r = 0; for (const id of w.czlonkowie) { const e = m.el(id); if (m.parami(e.typ)) r = Math.max(r, +m.parametry(e).srednica || 40); }
      if (r) jezdne.push({ w, r });
    }
    for (const j of jezdne.slice(1)) {
      const o = jezdne[0], d = skal(o.w.os, j.w.os); if (j.w.grupa === o.w.grupa || Math.abs(d) < 0.99) continue;
      const f = o.w.k * (o.r / j.r) * (d > 0 ? 1 : -1) / j.w.k, stara = j.w.grupa;
      for (const x of this.wirniki.values()) if (x.grupa === stara) { x.k *= f; x.grupa = o.w.grupa; }
      for (const k of this.konflikty) if (k.grupa === stara) k.grupa = o.w.grupa;
    }
    // pętle: spięcia dwóch otworów; zespół to grupy powiązane spięciami
    const przodkowie = id => { const out = [], byly = new Set(); let e = m.el(id); while (e && !byly.has(e.id)) { byly.add(e.id); out.push(e); e = e.rodzic != null ? m.el(e.rodzic) : null; } return out; };
    for (const s of m.spiecia) {
      const a = m.el(s.a), b = m.el(s.b), za = a && m.zaczep(a, s.za), zb = b && m.zaczep(b, s.zb); if (!za || !zb) continue;
      const lancuch = [...przodkowie(a.id), ...przodkowie(b.id)], wir = [...new Set(lancuch.map(e => this.wirniki.get(e.id)).filter(Boolean))];
      this.petle.push({ s, a, b, pa: m.stykZaczepu(za, s.sa).p, pb: m.stykZaczepu(zb, s.sb).p, wir, zle: !!(za.poza || zb.poza), elementy: [...new Set(lancuch.map(e => e.id))] });
    }
    const korzen = g => { while (this._zesp.get(g) !== g) g = this._zesp.get(g); return g; };
    this._zesp = new Map(); for (const w of this.wirniki.values()) this._zesp.set(w.grupa, w.grupa);
    for (const p of this.petle) for (let i = 1; i < p.wir.length; i++) { const x = korzen(p.wir[0].grupa), y = korzen(p.wir[i].grupa); if (x !== y) this._zesp.set(y, x); }
    for (const w of this.wirniki.values()) w.zespol = korzen(w.grupa);
    // suwak, który po zmianie skoku albo z pliku stoi poza prowadnicą, wraca na jej koniec
    for (const w of this.wirniki.values()) if (w.rodzaj === 'przesuw') { const g = w.z.skok / 2, s0 = w.el.suw || 0, s1 = Math.max(-g, Math.min(g, s0)); if (s1 !== s0) { w.el.suw = s1; zmiana = true; } }
    // domknięcie pętli po zmianie modelu (np. po zmianie długości belki); pętla, która się nie domyka, świeci na czerwono
    if (this.petle.length) {
      const przed = this.stan();
      const zespoly = new Set(this.petle.flatMap(p => p.wir.map(w => w.zespol)));
      // otwór spięcia, którego już nie ma (część stała się krótsza)
      for (const p of this.petle) if (p.zle && p.wir.length) this.konflikty.push({ rodzaj: 'spiecie', ids: [p.a.id, p.b.id], zespol: p.wir[0].zespol });
      // spięcie dwóch części, z których żadna się nie rusza: otwory muszą już się pokrywać
      for (const p of this.petle) if (!p.wir.length && (p.zle || this.blad(p) > 1)) this.konflikty.push({ rodzaj: 'spiecie', ids: [p.a.id, p.b.id], zespol: null });
      for (const zs of zespoly) if (!this.rozwiaz(zs, null)) for (const p of this.petle) if (p.wir.some(w => w.zespol === zs) && this.blad(p) > 1) this.konflikty.push({ rodzaj: 'spiecie', ids: [p.a.id, p.b.id], zespol: zs });
      if (this.stan() !== przed) zmiana = true;
    }
    if (zmiana) m.zmiana();
    return zmiana;
  }

  /* ---------- położenia liczone szybko, ze stałych złączy ---------- */
  poza(id, pam) {
    if (pam.has(id)) return pam.get(id);
    const m = this.model, e = m.el(id); pam.set(id, JEDN);
    const r = e.rodzic != null && m.el(e.rodzic), z = r && (this._z.has(id) ? this._z.get(id) : m.zlacze(e));
    let o = JEDN;
    if (r) { const rm = this.poza(r.id, pam); o = z ? razy(rm, z.A, przesun(...z.n.map(v => v * (z.swoboda === 'przesuw' ? e.suw || 0 : 0))), mObrot(z.n, z.kat0 + (z.swoboda === 'obrot' || z.luzna ? e.kat || 0 : 0) - (z.luzna ? r.kat || 0 : 0)), z.B) : rm; }
    pam.set(id, o); return o;
  }
  blad(p, pam = new Map()) { return dl(odj(punkt(this.poza(p.a.id, pam), p.pa), punkt(this.poza(p.b.id, pam), p.pb))); }
  stan() { return [...this.wirniki.values()].map(w => (w.rodzaj === 'przesuw' ? w.el.suw || 0 : w.el.kat || 0)).join(); }
  wez(w) { return w.rodzaj === 'przesuw' ? w.el.suw || 0 : w.el.kat || 0; }
  daj(w, v) { if (!Number.isFinite(v)) return; if (w.rodzaj === 'przesuw') w.el.suw = v; else w.el.kat = ((v % 360) + 360) % 360; }
  // przesuwa całą grupę o dt (w jednostkach wirnika w)
  // członkowie grup zapamiętani (rusz woła się setki razy na krok przy domykaniu pętli)
  grupaCzl(g) { if (this._czlZ !== this.wirniki) { this._czl = new Map(); for (const x of this.wirniki.values()) { if (!this._czl.has(x.grupa)) this._czl.set(x.grupa, []); this._czl.get(x.grupa).push(x); } this._czlZ = this.wirniki; } return this._czl.get(g) || []; }
  rusz(w, dt) {
    for (const x of this.grupaCzl(w.grupa)) this.daj(x, this.wez(x) + dt * x.k / w.k);
    // lina na bębnie: nawija się razem z obrotem (kąt bez zawijania co 360°, w stopniach)
    for (const p of this.model.pasy || []) if (p.rodzaj === 'lina') { const x = this._wl && this._wl.get(p.a); if (x && x.grupa === w.grupa) p.nawin = (p.nawin || 0) + dt * x.k / w.k; }
  }
  // długość liny pod bębnem (jednostki): skraca się, gdy bęben nawija
  dlugoscLiny(p) { return this.model.dlugoscLiny(p); }
  // czy suwaki zespołu (albo wszystkie) mieszczą się w skoku swoich prowadnic
  wGranicach(zespol) {
    for (const w of this.wirniki.values()) if (w.rodzaj === 'przesuw' && (zespol === undefined || w.zespol === zespol) && Math.abs(w.el.suw || 0) > w.z.skok / 2 + 0.01) return false;
    // lina: hak nie wjedzie w bęben ani nie zjedzie niżej, niż pozwala jej długość
    for (const p of this.model.pasy || []) if (p.rodzaj === 'lina') { const x = this._wl && this._wl.get(p.a); if (zespol !== undefined && (!x || x.zespol !== zespol)) continue; const L = this.dlugoscLiny(p); if (L < 12 || L > p.dl * 2 + 40) return false; }
    return true;
  }
  // Domyka pętle zespołu: zmienia grupy inne niż stała (ta, którą ktoś kręci), aż spięte otwory się pokryją.
  // Metoda Levenberga–Marquardta z pochodnymi liczonymi różnicowo. false — nie da się domknąć.
  rozwiaz(zespol, stala) {
    const wszystkie = [...this.wirniki.values()], start = wszystkie.map(w => this.wez(w));
    if (this.domknij(zespol, stala)) return true;
    wszystkie.forEach((w, i) => this.daj(w, start[i]));   // nieudana próba niczego nie przestawia
    if (stala != null) return false;
    // Pierwsze domknięcie (po spięciu albo zmianie wymiarów): z położenia wyprostowanego nie widać, w którą stronę zgiąć
    // dźwignie, więc próbujemy z kilku wychyleń. Kręcenie (stala) tego nie robi — mechanizm nie może przeskoczyć.
    const wir = [...new Set(this.petle.filter(p => p.wir.some(w => w.zespol === zespol)).flatMap(p => p.wir))], przed = wir.map(w => this.wez(w));
    let ziarno = 12345; const los = () => { ziarno = (ziarno * 1103515245 + 12345) & 0x7fffffff; return ziarno / 0x7fffffff; };
    for (let proba = 0; proba < 24; proba++) {
      wir.forEach((w, i) => this.daj(w, w.rodzaj === 'przesuw' ? przed[i] : przed[i] + (los() * 2 - 1) * (30 + 6 * proba)));
      if (this.domknij(zespol, null) && this.wGranicach()) return true;
    }
    wszystkie.forEach((w, i) => this.daj(w, start[i]));   // także zębatki grup, które próby przestawiły
    return false;
  }
  // Pętle zespołu rozpadają się zwykle na niezależne części (np. każda noga osobno, gdy oś korby jest ustalona):
  // każdą domykamy osobno — to kilka razy szybciej niż jeden wielki układ.
  domknij(zespol, stala) {
    const petle = this.petle.filter(p => p.wir.some(w => w.zespol === zespol)); if (!petle.length) return true;
    const wolne = p => new Set(p.wir.filter(w => w.grupa !== stala).map(w => w.grupa)), czesci = [];
    for (const p of petle) { const g = wolne(p); const z = czesci.filter(c => [...g].some(x => c.g.has(x))); const nowa = { p: [p], g };
      for (const c of z) { nowa.p.push(...c.p); for (const x of c.g) nowa.g.add(x); czesci.splice(czesci.indexOf(c), 1); } czesci.push(nowa); }
    if (czesci.length > 1) return czesci.every(c => this.domknijCzesc(c.p, stala));
    return this.domknijCzesc(petle, stala);
  }
  domknijCzesc(petle, stala) {
    const grupy = [...new Set(petle.flatMap(p => p.wir).filter(w => w.grupa !== stala).map(w => w.grupa))].map(g => this.wirniki.get(g));
    const reszta = () => { const pam = new Map(), r = []; for (const p of petle) r.push(...odj(punkt(this.poza(p.a.id, pam), p.pa), punkt(this.poza(p.b.id, pam), p.pb))); return r; };
    // ciepły start przy kręceniu: każda grupa rusza się tak, jak w poprzednim kroku (mechanizm idzie płynnie)
    const klucz = stala != null ? grupy.map(g => g.grupa).join(',') : null, przed = grupy.map(g => this.wez(g));
    if (klucz && this._ruch && this._ruch.has(klucz)) { const d = this._ruch.get(klucz), r0 = Math.hypot(...reszta()); grupy.forEach((g, i) => this.rusz(g, d[i])); if (Math.hypot(...reszta()) > r0) grupy.forEach((g, i) => this.rusz(g, -d[i])); }
    let r = reszta(), e = Math.hypot(...r), lam = 1e-3;
    if (!grupy.length) return e < 0.5;
    for (let it = 0; it < 60 && e > 0.02; it++) {
      const n = grupy.length, J = [];
      for (const g of grupy) { const h = g.rodzaj === 'przesuw' ? 0.05 : 0.02; this.rusz(g, h); const r2 = reszta(); this.rusz(g, -h); J.push(r2.map((v, i) => (v - r[i]) / h)); }
      const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => skal3(J[i], J[j]))), b = J.map(c => -skal3(c, r));
      let lepiej = false;
      for (let proba = 0; proba < 8 && !lepiej; proba++) {
        const d = uklad(A.map((w, i) => w.map((v, j) => v + (i === j ? lam * (1 + v) : 0))), b); if (!d) { lam *= 10; continue; }
        // jeden krok najwyżej o 25° albo 25 jednostek, żeby mechanizm nie przeskoczył na drugą gałąź
        const naj = Math.max(...d.map(Math.abs)), sk = naj > 25 ? 25 / naj : 1;
        grupy.forEach((g, i) => this.rusz(g, d[i] * sk));
        const r2 = reszta(), e2 = Math.hypot(...r2);
        if (e2 < e) { r = r2; e = e2; lam = Math.max(1e-6, lam / 3); lepiej = true; } else { grupy.forEach((g, i) => this.rusz(g, -d[i] * sk)); lam *= 10; }
      }
      if (!lepiej) break;
    }
    if (klucz && e < 0.5) { if (!this._ruch) this._ruch = new Map(); this._ruch.set(klucz, grupy.map((g, i) => { let d = this.wez(g) - przed[i]; if (g.rodzaj !== 'przesuw') d = ((d + 540) % 360) - 180; return d; })); }
    return e < 0.5;
  }

  // wirnik, do którego należy element (albo null)
  wirnik(id) { return (this._wl && this._wl.get(id)) || null; }
  grupa(w) { return [...this.wirniki.values()].filter(x => x.grupa === w.grupa); }
  // wszystko, co rusza się, gdy rusza się w: jego grupa i grupy spięte z nią dźwigniami
  zespol(w) { return [...this.wirniki.values()].filter(x => x.zespol === w.zespol); }
  // zawieszenie: w zespole jest część ze sprężyną (wahacz albo amortyzator w pętli z belką) — w jeździe ugina się sam
  sprezynowy(w) { return this.zespol(w).some(x => (this.model.czesc(x.el) || {}).sprezyna); }
  wPetli(w) { return this.petle.some(p => p.wir.some(x => x.zespol === w.zespol)); }
  zablokowana(w) { return this.konflikty.some(k => (k.rodzaj === 'blokada' && this.zespol(w).some(x => x.grupa === k.grupa)) || (k.rodzaj === 'spiecie' && k.zespol === w.zespol)); }
  // ślimak hamuje: kręcić da się tylko od jego strony. true — wirnik w leży po stronie zębatki.
  zaSlimakiem(w) {
    for (const s of this.zazebienia) {
      if (s.rodzaj !== 'slimak' || s.A.w.grupa !== w.grupa) continue;
      const byl = new Set([w.id]), kolejka = [w]; let doszedl = w === s.A.w;
      while (kolejka.length && !doszedl) {
        const W = kolejka.shift();
        for (const zz of this.zazebienia) { if (zz === s) continue; const X = zz.A.w === W ? zz.B.w : zz.B.w === W ? zz.A.w : null; if (!X || byl.has(X.id)) continue; if (X === s.A.w) { doszedl = true; break; } byl.add(X.id); kolejka.push(X); }
      }
      if (!doszedl) return true;
    }
    return false;
  }
  // rusza wirnik o delta (stopnie albo jednostki) razem ze wszystkim, co jest z nim związane;
  // false, gdy mechanizm jest zablokowany albo doszedł do końca ruchu
  // Ruch zatrzymuje się też na przeszkodzie: gdyby po kroku coś nowego w coś weszło (część w część, oś w belkę),
  // krok jest cofany — tak jak w prawdziwym modelu ramię oprze się o podwozie, a lufa o antenę.
  // bezKolizji: bez sprawdzania przeszkód (jazda: drobne ugięcia zawieszenia co klatkę; wydajność, 4.12.2026). Ugięcie
  // ogranicza skok amortyzatora (stary wahacz bez amortyzatora — tylko ±0,4 rad w jazda.js), a przegląd kolizji sprawdza
  // zawieszenie gotowych maszyn w całym zakresie; w maszynie własnej koło może w jeździe wejść w ramę (program ostrzega,
  // nie zabrania).
  krec(w, delta, bezKolizji = false) {
    if (this.zablokowana(w) || this.zaSlimakiem(w)) return false;
    if (bezKolizji) return this.rusz2(w, delta);
    const start = [...this.wirniki.values()].map(x => [x, this.wez(x)]), liny = (this.model.pasy || []).map(p => [p, p.nawin]), przedtem = new Set(this.model.uwagi().keys());
    const wynik = this.rusz2(w, delta);
    if (wynik) { let nowa = false; for (const id of this.model.uwagi().keys()) if (!przedtem.has(id)) { nowa = true; break; } if (nowa) { for (const [x, v] of start) this.daj(x, v); for (const [p, n] of liny) p.nawin = n; this.model.zmiana(); return false; } }
    return wynik;
  }
  rusz2(w, delta) {
    const petle = this.wPetli(w), kroki = petle ? Math.max(1, Math.ceil(Math.abs(delta) / 3)) : 1;
    for (let i = 0; i < kroki; i++) {
      const przed = [...this.wirniki.values()].map(x => [x, this.wez(x)]), liny = (this.model.pasy || []).map(p => [p, p.nawin]);
      this.rusz(w, delta / kroki);
      if ((petle && !this.rozwiaz(w.zespol, w.grupa)) || !this.wGranicach(w.zespol)) { for (const [x, v] of przed) this.daj(x, v); for (const [p, n] of liny) p.nawin = n; this.model.zmiana(); return i > 0; }
    }
    this.model.zmiana();
    return true;
  }
  // przełożenia w grupie względem wirnika w: [{ w, q }] — q obrotów na jeden obrót w (ujemne: w przeciwną stronę);
  // dla suwaka q to milimetry na obrót, a dla części poruszanych dźwigniami q jest puste (razem: true)
  przelozenia(w) {
    const out = this.grupa(w).map(x => {
      if (x.rodzaj === w.rodzaj) return { w: x, q: x.k / w.k * (x.rodzaj === 'obrot' && skal(x.os, w.os) < 0 ? -1 : 1) };
      return { w: x, q: null, mm: x.rodzaj === 'przesuw' ? Math.abs(x.k / w.k) * 360 * 0.4 : null, razem: x.rodzaj !== 'przesuw' };
    });
    for (const x of this.zespol(w)) if (x.grupa !== w.grupa) out.push({ w: x, q: null, razem: true });
    return out;
  }
}
const skal3 = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
// układ równań liniowych A·x = b (eliminacja Gaussa z wyborem elementu głównego); null, gdy osobliwy
function uklad(A, b) {
  const n = b.length, M = A.map((w, i) => [...w, b[i]]);
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    if (Math.abs(M[p][k]) < 1e-12) return null;
    [M[k], M[p]] = [M[p], M[k]];
    for (let i = k + 1; i < n; i++) { const f = M[i][k] / M[k][k]; for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
  return x;
}

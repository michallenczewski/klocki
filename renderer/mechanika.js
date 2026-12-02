// Mechanika: co się obraca i co kręci się razem. Bez fizyki — tylko połączenia.
// Wirnik to oś z tym, co siedzi na niej sztywno (otwór krzyżowy), albo część na kołku bez tarcia (wieżyczka, śmigło).
// Zębatki na równoległych osiach zazębiają się, gdy rozstaw osi równa się połowie sumy zębów w milimetrach (moduł 1,
// jak w LEGO Technic). Bez okna i three.js — działa też w node (sprawdziany).
import * as K from './katalog.js';
import { punkt, kierunek } from './macierze.js';

const MM = 2.5, RAD = Math.PI / 180;
const skal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const krz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const odj = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dl = a => Math.hypot(a[0], a[1], a[2]);
// wektor v obrócony wokół osi a (jednostkowej) o kąt f (radiany)
function obroc(v, a, f) { const c = Math.cos(f), s = Math.sin(f), k = krz(a, v), d = skal(a, v) * (1 - c); return [v[0] * c + k[0] * s + a[0] * d, v[1] * c + k[1] * s + a[1] * d, v[2] * c + k[2] * s + a[2] * d]; }
const zawin = (x, okres) => { x = ((x % okres) + okres) % okres; return x > okres / 2 ? x - okres : x; };

export class Mechanika {
  constructor(model) { this.model = model; this.wirniki = new Map(); this.zazebienia = []; this.konflikty = []; }

  // Buduje wirniki i zazębienia z modelu i ustawia zębatki ząb w lukę (zmienia kąty osi). Oddaje true, gdy zmienił kąty.
  przelicz() {
    const m = this.model, u = m.uklad();
    this.wirniki = new Map(); this.zazebienia = []; this.konflikty = [];
    const sztywne = (id, byly = new Set()) => {   // wszystko, co kręci się razem z elementem: części na krzyżu i to, co na nich siedzi
      if (byly.has(id)) return []; byly.add(id);   // uszkodzony plik może mieć pętlę rodziców
      const out = [id];
      for (const d of m.dzieci(id)) {
        const r = m.el(id), pz = m.zaczep(r, d.zaczepRodzica), cz = m.zaczep(d, d.zaczep), pr = pz && cz && K.para(m.kat, cz.typ, pz.typ);
        if (r.typ === 'os' && pr && pr.swoboda !== 'sztywno') continue;   // luźna część na osi (np. belka) nie kręci się z osią
        if (m.czesc(d).lacznik && d.typ !== 'os' && d.nalezy != null) continue;   // kołki należą do części, które trzymają
        out.push(...sztywne(d.id, byly));
      }
      for (const k of m.elementy) if (k.nalezy === id && m.czesc(k).lacznik && k.typ !== 'os') out.push(k.id);
      return out;
    };
    for (const e of m.elementy) {
      const r = e.rodzic != null && m.el(e.rodzic); if (!r) continue;
      let w = null;
      if (e.typ === 'os') w = { id: e.id, el: e, os: kierunek(u.get(e.id).m, [0, 1, 0]), p: punkt(u.get(e.id).m, [0, 0, 0]) };
      else if (m.czesc(e).kolek === 'kolek-bez-tarcia' && m.naKolkach(e)) {
        const pz = m.zaczep(r, e.zaczepRodzica); if (!pz) continue;
        const st = m.wSwiecie(r, pz, e.strona); w = { id: e.id, el: e, os: st.n, p: st.p, luzny: true };
      }
      if (!w) continue;
      w.czlonkowie = sztywne(e.id); w.kola = []; w.k = 1; w.grupa = e.id;
      this.wirniki.set(e.id, w);
    }
    // zębatki: część z polem „zebatka” nasadzona na oś
    const kola = [];
    for (const w of this.wirniki.values()) for (const id of w.czlonkowie) {
      const e = m.el(id), c = m.czesc(e); if (!c || c.zebatka === undefined || e.rodzic !== w.id) continue;
      const mm = u.get(id).m, z = Math.round(K.wartosc(m.kat, c, m.parametry(e), c.zebatka));
      const k = { id, w, z, c: punkt(mm, [0, 0, 0]), t: kierunek(mm, [0, 0, 1]) }; w.kola.push(k); kola.push(k);
    }
    for (let i = 0; i < kola.length; i++) for (let j = i + 1; j < kola.length; j++) {
      const A = kola[i], B = kola[j]; if (A.w === B.w || Math.abs(skal(A.w.os, B.w.os)) < 0.999) continue;
      const d = odj(B.c, A.c), wzdluz = skal(d, A.w.os), r = odj(d, A.w.os.map(v => v * wzdluz)), odl = dl(r), ma = (A.z + B.z) / 2 * MM;
      if (Math.abs(wzdluz) > 10) continue;                                    // nie leżą w jednej płaszczyźnie
      if (Math.abs(odl - ma) < 1.5) this.zazebienia.push({ A, B, e1: r.map(v => v / odl) });
      else if (odl < ma - 1.5) this.konflikty.push({ rodzaj: 'wchodza', ids: [A.id, B.id] });   // zęby wchodzą w siebie
    }
    // przejście po zazębieniach: przełożenia (k = obrót wirnika na obrót pierwszego w grupie) i ustawienie zębów
    let zmiana = false; const byl = new Set();
    for (const start of this.wirniki.values()) {
      if (byl.has(start.id)) continue;
      byl.add(start.id); start.k = 1; start.grupa = start.id;
      const kolejka = [start];
      while (kolejka.length) {
        const W = kolejka.shift();
        for (const zz of this.zazebienia) {
          const odA = zz.A.w === W; if (!odA && zz.B.w !== W) continue;
          const A = odA ? zz.A : zz.B, B = odA ? zz.B : zz.A, a = A.w.os, e1 = odA ? zz.e1 : zz.e1.map(v => -v), e2 = krz(a, e1);
          const kat = v => Math.atan2(skal(v, e2), skal(v, e1)), sAB = skal(B.w.os, a) > 0 ? 1 : -1;
          const kB = -A.w.k * A.z / B.z * sAB;
          // ząb A w punkcie styku ↔ luka B: (π − θB)·zB ≡ π − (−θA)·zA
          const uA = -kat(A.t) * A.z, chce = Math.PI - (Math.PI - uA) / B.z, delta = zawin(chce - kat(B.t), 2 * Math.PI / B.z);
          if (!byl.has(B.w.id)) {
            byl.add(B.w.id); B.w.k = kB; B.w.grupa = start.id; kolejka.push(B.w);
            if (Math.abs(delta) > 1e-6) {
              B.w.el.kat = ((((B.w.el.kat || 0) + sAB * delta / RAD) % 360) + 360) % 360; zmiana = true;
              for (const g of B.w.kola) g.t = obroc(g.t, a, delta);
            }
          } else if (Math.abs(B.w.k - kB) > 1e-6 || Math.abs(delta) > 0.25 * 2 * Math.PI / B.z) {
            if (!this.konflikty.some(x => x.ids.includes(A.id) && x.ids.includes(B.id))) this.konflikty.push({ rodzaj: 'blokada', ids: [A.id, B.id], grupa: start.id });
          }
        }
      }
    }
    if (zmiana) m.zmiana();
    return zmiana;
  }

  // wirnik, do którego należy element (albo null)
  wirnik(id) { for (const w of this.wirniki.values()) if (w.czlonkowie.includes(id)) return w; return null; }
  grupa(w) { return [...this.wirniki.values()].filter(x => x.grupa === w.grupa); }
  zablokowana(w) { return this.konflikty.some(k => k.rodzaj === 'blokada' && k.grupa === w.grupa); }
  // obraca wirnik o delta stopni razem ze wszystkim, co jest z nim zazębione; false, gdy mechanizm jest zablokowany
  krec(w, delta) {
    if (this.zablokowana(w)) return false;
    for (const x of this.grupa(w)) x.el.kat = ((((x.el.kat || 0) + delta * x.k / w.k) % 360) + 360) % 360;
    this.model.zmiana();
    return true;
  }
  // przełożenia w grupie względem wirnika w: [{ w, q }] — q obrotów na jeden obrót w (ujemne: w przeciwną stronę)
  przelozenia(w) { return this.grupa(w).map(x => ({ w: x, q: x.k / w.k * (skal(x.os, w.os) >= 0 ? 1 : -1) })); }
}

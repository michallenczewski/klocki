// Jazda po torze: prosta fizyka w widoku z boku (płaszczyzna X–Z modelu). Cała maszyna jest jedną bryłą sztywną
// (położenie, pochylenie), a mechanizm kręci się ze stałą prędkością jak w „Pokręć”. Z podłożem stykają się punkty
// na obrysach części (obwody kół i zębatek, rogi belek); każdy punkt w przeszkodzie dostaje sprężystą siłę wypychającą
// i tarcie — dlatego koło toczy pojazd, noga go przestawia, a szprycha wciąga na stopień.
// To zabawa, nie obliczenia: bez sił w mechanizmie, bez wywracania na bok. Bez okna — działa też w node (sprawdziany).
import { punkt } from './macierze.js';

const G = 24525;          // przyspieszenie ziemskie w jednostkach LDraw na s² (9,81 m/s²)
const K_N = G * 1.5, C_N = 2 * Math.sqrt(K_N) * 0.6, C_T = 250, MI = 0.9;   // sprężyna i tłumienie styku, tarcie
const DT = 1 / 600;

// Tory: lista prostokątów [x0, x1, z0, z1] w jednostkach LDraw; start w x = 0, tor kończy się w ±koniec (meta).
// Przeszkody są po obu stronach, bo maszyna może ruszyć w każdą z nich.
const lustro = l => [...l, ...l.map(([a, b, c, d]) => [-b, -a, c, d])];
const ziemia = k => [-k - 260, k + 260, -200, 0];
export const TORY = {
  plasko: { nazwa: 'Płasko', koniec: 2400, pudla: k => [ziemia(k)] },
  garby: { nazwa: 'Garby', koniec: 2700, pudla: k => [ziemia(k), ...lustro([0, 1, 2, 3, 4, 5].map(i => [450 + i * 320, 450 + i * 320 + 70, 0, 14 + i * 7]))] },
  schody: { nazwa: 'Schody', koniec: 2000, pudla: k => [ziemia(k), ...lustro([0, 1, 2, 3, 4].map(i => [450 + i * 170, k + 260, i * 34, (i + 1) * 34]))] },
  szczelina: { nazwa: 'Dziura', koniec: 2900, pudla: k => [[-500, 500, -200, 0], ...lustro([[640, 1700, -200, 0], [1940, k + 260, -200, 0]])] },
};
const START = 260;   // z tej wysokości (ok. 10 cm) maszyna spada na tor

// punkty obrysu prostej bryły w układzie części
function probki(b) {
  const out = [], m = b.macierz, dodaj = (x, y, z) => out.push(punkt(m, [x, y, z]));
  if (b.ksztalt === 'prostopadloscian') { const [a, c, d] = b.rozmiar.map(v => v / 2); for (let k = 0; k < 8; k++) dodaj(k & 1 ? a : -a, k & 2 ? c : -c, k & 4 ? d : -d); }
  else if (b.ksztalt === 'kula') { for (let i = 0; i < 12; i++) { const f = i * Math.PI / 6; dodaj(b.r * Math.cos(f), 0, b.r * Math.sin(f)); } }
  else if (b.ksztalt === 'walec') {
    const r = Math.max(b.r, b.r2 || 0), n = r > 20 ? 36 : 12, o = 'xyz'.indexOf(b.os);
    for (let i = 0; i < n; i++) { const f = i * 2 * Math.PI / n, p = [0, 0, 0]; p[(o + 1) % 3] = r * Math.cos(f); p[(o + 2) % 3] = r * Math.sin(f); dodaj(...p); }
  } else if (b.ksztalt === 'profil') { for (const [u, v] of b.punkty) dodaj(...(b.os === 'y' ? [u, 0, v] : b.os === 'x' ? [0, u, v] : [u, v, 0])); }
  return out;
}

export class Jazda {
  // naped: wirnik, którym kręci silnik; predkosc: stopnie (albo jednostki) na sekundę;
  // dodatkowe: inne napędy [{ w, v }] — np. koła, gdy główny napęd kręci czymś innym
  constructor(model, mech, tor, naped, predkosc, dodatkowe = []) {
    this.model = model; this.mech = mech; this.tor = TORY[tor] ? tor : 'plasko'; this.koniec = TORY[this.tor].koniec; this.pudla = TORY[this.tor].pudla(this.koniec);
    this.naped = naped; this.predkosc = predkosc; this.dodatkowe = dodatkowe;
    this.lokalne = new Map();
    for (const e of model.elementy) {
      if (model.czesc(e).lacznik) continue;
      const p = []; for (const b of model.bryla(e)) if (b.rola !== 'otwor') p.push(...probki(b));
      if (p.length) this.lokalne.set(e.id, p);
    }
    this.reset();
  }
  // punkty obrysu całej maszyny w układzie modelu: [x, z, x, z, …]
  punkty() {
    const u = this.model.uklad(), out = [];
    for (const [id, l] of this.lokalne) { const m = u.get(id).m; for (const p of l) { const q = punkt(m, p); out.push(q[0], q[2]); } }
    return out;
  }
  // środek (średnia punktów) i promień bezwładności²
  masa(P) {
    let sx = 0, sz = 0; const n = P.length / 2; for (let i = 0; i < P.length; i += 2) { sx += P[i]; sz += P[i + 1]; }
    const cx = sx / n, cz = sz / n; let r2 = 0; for (let i = 0; i < P.length; i += 2) r2 += (P[i] - cx) ** 2 + (P[i + 1] - cz) ** 2;
    return { cx, cz, I: Math.max(400, r2 / n) };
  }
  reset() {
    this.P = this.punkty(); const { cx, cz } = this.masa(this.P);
    let minZ = Infinity; for (let i = 1; i < this.P.length; i += 2) minZ = Math.min(minZ, this.P[i]);
    // maszyna zawisa nad torem środkiem w x = 0 i spada na niego
    this.s = { x: 0, z: (Number.isFinite(minZ) ? cz - minZ : 0) + START, kat: 0, vx: 0, vz: 0, w: 0 };
    this.czas = 0; this.stan = null;   // stan: null — jedzie, 'meta' — dojechała do końca toru, 'spadla' — wypadła z toru
  }
  // położenie początku układu modelu na torze i pochylenie (dla widoku)
  poza() { const { cx, cz } = this.masa(this.P), c = Math.cos(this.s.kat), s = Math.sin(this.s.kat); return { x: this.s.x - (cx * c + cz * s), z: this.s.z - (-cx * s + cz * c), kat: this.s.kat }; }
  // jeden krok animacji (dt sekund): mechanizm o kawałek dalej, potem fizyka małymi krokami
  krok(dt) {
    if (this.stan) return this.stan;
    dt = Math.min(dt, 0.05);
    const P0 = this.P;
    if (this.naped && this.predkosc) this.mech.krec(this.naped, this.predkosc * dt);
    for (const d of this.dodatkowe) this.mech.krec(d.w, d.v * dt);
    const P1 = this.punkty(); if (P1.length !== P0.length) { this.P = P1; return; }
    const { cx, cz, I } = this.masa(P1), n = Math.max(1, Math.ceil(dt / DT)), h = dt / n, st = this.s, pudla = this.pudla;
    for (let k = 0; k < n; k++) {
      const a = (k + 1) / n, c = Math.cos(st.kat), s = Math.sin(st.kat);
      let fx = 0, fz = -G, mom = 0;
      const styki = [];
      for (let i = 0; i < P1.length; i += 2) {
        // punkt względem środka masy, w układzie modelu i w świecie
        const mx = P0[i] + (P1[i] - P0[i]) * a - cx, mz = P0[i + 1] + (P1[i + 1] - P0[i + 1]) * a - cz, rx = mx * c + mz * s, rz = -mx * s + mz * c, X = st.x + rx, Z = st.z + rz;
        let gl = 0, nx = 0, nz = 1;
        for (const [x0, x1, z0, z1] of pudla) {
          if (X <= x0 || X >= x1 || Z <= z0 || Z >= z1) continue;
          const g = z1 - Z, l = X - x0, p = x1 - X, d = Math.min(g, l, p);   // najkrótsza droga na zewnątrz: w górę albo w bok
          if (d > gl) { gl = d; if (d === g) { nx = 0; nz = 1; } else if (d === l) { nx = -1; nz = 0; } else { nx = 1; nz = 0; } }
        }
        if (gl) styki.push(i, rx, rz, gl, nx, nz);
      }
      // siły dzielą się na wszystkie punkty styku (inaczej wiele punktów naraz dawałoby za sztywną sprężynę)
      const ile = styki.length / 6;
      for (let q = 0; q < styki.length; q += 6) {
        const i = styki[q], rx = styki[q + 1], rz = styki[q + 2], gl = styki[q + 3], nx = styki[q + 4], nz = styki[q + 5];
        // prędkość punktu: ruch bryły + ruch mechanizmu
        const ux = (P1[i] - P0[i]) / dt, uz = (P1[i + 1] - P0[i + 1]) / dt, vx = st.vx + st.w * rz + ux * c + uz * s, vz = st.vz - st.w * rx - ux * s + uz * c;
        const vn = vx * nx + vz * nz, tx = nz, tz = -nx, vt = vx * tx + vz * tz;
        const Fn = Math.max(0, (K_N * Math.min(gl, 12) - C_N * vn) / ile), Ft = Math.max(-MI * Fn, Math.min(MI * Fn, -C_T * vt / ile));
        const Fx = Fn * nx + Ft * tx, Fz = Fn * nz + Ft * tz;
        fx += Fx; fz += Fz; mom += Fx * rz - Fz * rx;
      }
      st.vx += fx * h; st.vz += fz * h; st.w += mom / I * h;
      st.w *= 1 - 0.4 * h;   // odrobina tłumienia, żeby maszyna nie kołysała się w nieskończoność
      st.x += st.vx * h; st.z += st.vz * h; st.kat += st.w * h;
    }
    this.P = P1; this.czas += dt;
    if (![st.x, st.z, st.kat, st.vx, st.vz, st.w].every(Number.isFinite)) { this.reset(); return null; }   // coś poszło źle: od nowa
    if (st.z < -500) this.stan = 'spadla'; else if (Math.abs(st.x) >= this.koniec) this.stan = 'meta';
    return this.stan;
  }
}

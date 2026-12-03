// Jazda po torze: prosta fizyka w widoku z boku (płaszczyzna X–Z modelu). Cała maszyna jest jedną bryłą sztywną
// (położenie, pochylenie), a mechanizm kręci się ze stałą prędkością jak w „Pokręć”. Z podłożem stykają się punkty
// na obrysach części (obwody kół i zębatek, rogi belek); każdy punkt w przeszkodzie dostaje sprężystą siłę wypychającą
// i tarcie — dlatego koło toczy pojazd, noga go przestawia, a szprycha wciąga na stopień.
// To zabawa, nie obliczenia: bez sił w mechanizmie, bez wywracania na bok. Bez okna — działa też w node (sprawdziany).
import { punkt, kierunek } from './macierze.js';
import * as K from './katalog.js';
const UTKNIECIE = 12;   // s bez postępu, po których jazda staje

const G = 24525;          // przyspieszenie ziemskie w jednostkach LDraw na s² (9,81 m/s²)
const K_N = G * 1.5, C_N = 2 * Math.sqrt(K_N) * 0.6, C_T = 250, MI = 0.9;   // sprężyna i tłumienie styku, tarcie
const DT = 1 / 600;

// Tory są nieskończone w obie strony (maszyna może ruszyć w każdą): przeszkody powstają w miarę jazdy.
// gen(a, b): prostokąty [x0, x1, z0, z1] (jednostki LDraw) dla odcinka a…b po dodatniej stronie startu (x ≥ 0).
const ROZBIEG = 450;
export const TORY = {
  plasko: { nazwa: 'Płasko', ikona: [['path', { d: 'M3 18h22' }]], gen: (a, b) => [[a - 50, b + 50, -200, 0]] },
  garby: { nazwa: 'Garby', ikona: [['path', { d: 'M3 19h3q3-8 6 0h4q3-8 6 0h3' }]], gen: (a, b) => { const o = [[a - 50, b + 50, -200, 0]]; for (let n = Math.max(0, Math.floor((a - ROZBIEG) / 320) - 1); ROZBIEG + n * 320 < b; n++) o.push([ROZBIEG + n * 320, ROZBIEG + n * 320 + 70, 0, 14 + (n % 6) * 7]); return o; } },
  // schody bez końca: sześć stopni w górę, sześć w dół i znowu; stopień ma 34 jednostki (ok. 14 mm)
  schody: { nazwa: 'Schody', ikona: [['path', { d: 'M2 21h4v-5h4v-5h8v5h4v5h4' }]], gen: (a, b) => { const o = a < ROZBIEG ? [[a - 50, ROZBIEG, -200, 0]] : []; for (let n = Math.max(0, Math.floor((a - ROZBIEG) / 170) - 1); ROZBIEG + n * 170 < b; n++) o.push([ROZBIEG + n * 170, ROZBIEG + (n + 1) * 170, -200, (n % 12 < 6 ? n % 12 + 1 : 11 - n % 12) * 34]); return o; } },
  // dziury coraz szersze: 48 mm, 64 mm, 80 mm… — każda maszyna w końcu trafi na swoją
  szczelina: { nazwa: 'Dziura', ikona: [['path', { d: 'M3 15h8v8M17 23v-8h8' }]], gen: (a, b) => { const o = []; let x = -50, n = 0, dl = ROZBIEG + 50; while (x < b) { if (x + dl > a) o.push([x, x + dl, -200, 0]); x += dl + 120 + n * 40; n++; dl = 900; } return o; } },
};
// tor w oknie x0…x1 wokół maszyny (obie strony startu)
export function odcinek(tor, x0, x1) {
  const g = TORY[tor].gen, o = [];
  if (x1 > 0) o.push(...g(Math.max(0, x0), x1));
  if (x0 < 0) o.push(...g(Math.max(0, -x1), -x0).map(([a, b, c, d]) => [-b, -a, c, d]));
  return o;
}
// maszyna staje tuż nad torem (dawniej spadała z 10 cm i chodzące się po tym przewracały — Michał, 3.12.2026)
const START = 4;
const OKNO = 1200;   // tor jest gotowy na tyle w każdą stronę od maszyny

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
  // krokFizyki: długość małego kroku fizyki (domyślnie 1/600 s; próba jazdy przy losowaniu liczy zgrubniej)
  constructor(model, mech, tor, naped, predkosc, dodatkowe = [], krokFizyki = DT) {
    this.dt = krokFizyki;
    this.model = model; this.mech = mech; this.tor = TORY[tor] ? tor : 'plasko'; this.srodek = null; this.pudla = []; this.ulozTor(0);
    this.naped = naped; this.predkosc = predkosc; this.dodatkowe = dodatkowe;
    this.lokalne = new Map();
    // zapadka (kółko z zapadką; zgłoszenie Michała 3.12.2026 — robak ma pełznąć): część sunie swobodnie tylko w kierunku
    // „zapadka” (wektor w jej układzie), w drugą stronę zapiera się pełnym tarciem
    this.zapadki = new Map();
    for (const e of model.elementy) {
      const c = model.czesc(e); if (c.lacznik) continue;
      const p = []; for (const b of model.bryla(e)) if (b.rola !== 'otwor') p.push(...probki(b));
      if (p.length) this.lokalne.set(e.id, p);
      // zapadka w przepisie: znak (1 albo −1) — w którą stronę kółko może się obracać wokół swojej osi (lokalne Y)
      if (p.length && c.zapadka !== undefined) { try { const v = K.wartosc(model.kat, c, model.parametry(e), c.zapadka); if (Number.isFinite(v) && v) this.zapadki.set(e.id, Math.sign(v)); } catch (err) {} }
    }
    this.reset();
  }
  // tor wokół miejsca x; true, gdy trzeba go narysować od nowa (maszyna odjechała o pół okna)
  ulozTor(x) {
    const sr = Math.round(x / (OKNO / 2)) * (OKNO / 2); if (sr === this.srodek) return false;
    this.srodek = sr; this.pudla = odcinek(this.tor, sr - OKNO * 1.5, sr + OKNO * 1.5); return true;
  }
  // wysokość toru pod maszyną (najwyższy prostokąt pod punktem x); −∞ nad dziurą
  poziom(x) { let z = -Infinity; for (const [x0, x1, , z1] of this.pudla) if (x >= x0 && x <= x1) z = Math.max(z, z1); return z; }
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
    this.pchniecie = 0; this.czas = 0; this.stan = null; this.dno = 0; this.znakT = 0; this.znakX = 0; this.ulozTor(0);   // stan: null — jedzie, 'spadla' — wpadła w dziurę, 'utknela' — stoi w miejscu
  }
  // położenie początku układu modelu na torze i pochylenie (dla widoku)
  poza() { const { cx, cz } = this.masa(this.P), c = Math.cos(this.s.kat), s = Math.sin(this.s.kat); return { x: this.s.x - (cx * c + cz * s), z: this.s.z - (-cx * s + cz * c), kat: this.s.kat }; }
  // Zabawka bez silnika: zamiast napędu czeka na popchnięcie. v — prędkość kół przy jednym pchnięciu (jak napęd).
  jakoZabawka(v) { this.zabawka = v || 0; this.pchniecie = 0; }
  // zabawka stoi i nic się nie dzieje (po opadnięciu na tor, bez pchnięcia)
  spoczynek() { const s = this.s; return this.zabawka && !this.pchniecie && this.czas > 1.5 && Math.abs(s.vx) < 2 && Math.abs(s.vz) < 2 && Math.abs(s.w) < 0.01; }
  // pchnięcie: maszyna przyspiesza; kolejne dokładają (najwyżej dwa naraz)
  popchnij() { if (!this.zabawka) return false; this.pchniecie = Math.min(2, this.pchniecie + 1); return true; }
  // jeden krok animacji (dt sekund): mechanizm o kawałek dalej, potem fizyka małymi krokami
  krok(dt) {
    if (this.stan) return this.stan;
    dt = Math.min(dt, 0.05);
    const P0 = this.P;
    // zabawka bez silnika: popchnięta toczy się i powoli zwalnia (koła kręcą się coraz wolniej)
    if (this.zabawka) { this.pchniecie *= Math.exp(-0.45 * dt); if (this.pchniecie < 0.03) this.pchniecie = 0; }
    const v = this.zabawka ? this.zabawka * this.pchniecie : this.predkosc;
    if (this.naped && v) this.mech.krec(this.naped, v * dt);
    for (const d of this.dodatkowe) this.mech.krec(d.w, d.v * dt);
    const P1 = this.punkty(); if (P1.length !== P0.length) { this.P = P1; return; }
    const { cx, cz, I } = this.masa(P1), n = Math.max(1, Math.ceil(dt / this.dt)), h = dt / n, st = this.s, pudla = this.pudla;
    // kierunek swobodny zapadki każdego punktu w układzie modelu (x, z); null — zwykłe tarcie
    let zap = null;
    if (this.zapadki.size) {
      zap = []; const u = this.model.uklad();
      // kółko obracające się dodatnio wokół osi a toczy się w stronę a × góra. Para kół na jednej osi: kierunek osi, na
      // której siedzą (drugie koło pary jest odbiciem lustrzanym — jego własna oś patrzy w drugą stronę)
      for (const [id, l] of this.lokalne) {
        const zn = this.zapadki.get(id); let d = null;
        if (zn) { const e = this.model.el(id), r = e.rodzic != null && this.model.el(e.rodzic), a = kierunek(u.get(r && r.typ === 'os' ? r.id : id).m, [0, 1, 0]), dx = zn * a[1]; if (Math.abs(dx) > 1e-3) d = [Math.sign(dx), 0]; }
        for (let j = 0; j < l.length; j++) zap.push(d);
      }
    }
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
        const Fn = Math.max(0, (K_N * Math.min(gl, 12) - C_N * vn) / ile);
        // zapadka: w kierunku swobodnym prawie bez tarcia (kółko się toczy), w przeciwnym — pełne tarcie
        let mi = MI; const zd = zap && zap[i / 2]; if (zd) { const dx = zd[0] * c + zd[1] * s, dz = -zd[0] * s + zd[1] * c; if (vt * (dx * tx + dz * tz) > 0) mi = MI * 0.04; }
        const Ft = Math.max(-mi * Fn, Math.min(mi * Fn, -C_T * vt / ile));
        const Fx = Fn * nx + Ft * tx, Fz = Fn * nz + Ft * tz;
        fx += Fx; fz += Fz; mom += Fx * rz - Fz * rx;
      }
      st.vx += fx * h; st.vz += fz * h; st.w += mom / I * h;
      st.w *= 1 - 0.4 * h;   // odrobina tłumienia, żeby maszyna nie kołysała się w nieskończoność
      st.x += st.vx * h; st.z += st.vz * h; st.kat += st.w * h;
    }
    this.P = P1; this.czas += dt;
    if (![st.x, st.z, st.kat, st.vx, st.vz, st.w].every(Number.isFinite)) { this.reset(); return null; }   // coś poszło źle: od nowa
    this.nowyTor = this.ulozTor(st.x);
    const p = this.poziom(st.x); if (Number.isFinite(p)) this.dno = p;
    if (st.z < this.dno - 500) this.stan = 'spadla';   // wpadła w dziurę: jazda staje
    // przez 12 sekund prawie bez postępu: maszyna utknęła (zawisła na krawędzi, oparła się o stopień) albo nie umie jechać.
    // Okno tego nie zatrzymuje (mocowanie się z przeszkodą jest ciekawe — Michał, 3.12.2026); stan służy sprawdzianom
    if (this.czas - this.znakT >= UTKNIECIE && !this.zabawka) {   // zabawka może stać: czeka na popchnięcie
      if (Math.abs(st.x - this.znakX) < 25 && this.czas > UTKNIECIE + 1) this.stan = 'utknela'; this.znakT = this.czas; this.znakX = st.x; }
    return this.stan;
  }
}

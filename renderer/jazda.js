// Jazda po torze: prosta fizyka, liczona głównie w widoku z boku (płaszczyzna X–Z modelu), z przechyłem na bok (roll). Cała maszyna jest jedną bryłą sztywną
// (położenie, pochylenie), a mechanizm kręci się ze stałą prędkością jak w „Pokręć”. Z podłożem stykają się punkty
// na obrysach części (obwody kół i zębatek, rogi belek); każdy punkt w przeszkodzie dostaje sprężystą siłę wypychającą
// i tarcie — dlatego koło toczy pojazd, noga go przestawia, a szprycha wciąga na stopień.
// To zabawa, nie obliczenia: bez sił w mechanizmie, z przechyłem na bok (przeszkody po jednej stronie toru), zawieszenie z wahaczy ze sprężyną. Bez okna — działa też w node (sprawdziany).
import { punkt, kierunek } from './macierze.js';
import * as K from './katalog.js';
// obrót punktu p wokół osi o (jednostkowej) przechodzącej przez punkt q o kąt f (rad)
function obrotWokol(p, q, o, f) { const d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], c = Math.cos(f), s = Math.sin(f), t = d[0] * o[0] + d[1] * o[1] + d[2] * o[2], k = [o[1] * d[2] - o[2] * d[1], o[2] * d[0] - o[0] * d[2], o[0] * d[1] - o[1] * d[0]]; return [0, 1, 2].map(i => q[i] + d[i] * c + k[i] * s + o[i] * t * (1 - c)); }
const UTKNIECIE = 12;   // s bez postępu, po których jazda staje
const KROK_ZAW = 2;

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
  // przeszkody na pół szerokości, na zmianę po lewej i po prawej: maszyna przechyla się na bok (zawieszenie pracuje)
  boki: { nazwa: 'Na boki', ikona: [['path', { d: 'M3 21h22' }], ['rect', { x: 5, y: 12, width: 6, height: 5, rx: 1 }], ['rect', { x: 17, y: 8, width: 6, height: 5, rx: 1 }]], gen: (a, b) => { const o = [[a - 50, b + 50, -200, 0]]; for (let n = Math.max(0, Math.floor((a - ROZBIEG) / 260) - 1); ROZBIEG + n * 260 < b; n++) { const x = ROZBIEG + n * 260, lewa = n % 2 === 0; o.push([x, x + 90 + (n % 3) * 30, 0, 12 + (n % 4) * 6, lewa ? 0 : -400, lewa ? 400 : 0]); } return o; } },
  // dziury coraz szersze: 48 mm, 64 mm, 80 mm… — każda maszyna w końcu trafi na swoją
  szczelina: { nazwa: 'Dziura', ikona: [['path', { d: 'M3 15h8v8M17 23v-8h8' }]], gen: (a, b) => { const o = []; let x = -50, n = 0, dl = ROZBIEG + 50; while (x < b) { if (x + dl > a) o.push([x, x + dl, -200, 0]); x += dl + 120 + n * 40; n++; dl = 900; } return o; } },
};
// tor w oknie x0…x1 wokół maszyny (obie strony startu)
export function odcinek(tor, x0, x1) {
  const g = TORY[tor].gen, o = [];
  if (x1 > 0) o.push(...g(Math.max(0, x0), x1));
  if (x0 < 0) o.push(...g(Math.max(0, -x1), -x0).map(([a, b, c, d, ...y]) => [-b, -a, c, d, ...y]));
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
    this.zawieszenie();
    this.reset();
  }
  // Zawieszenie (Michał, 3.12.2026): wahacz ze sprężyną (część z „sprezyna” w przepisie, ruchomy na jednym kołku) ugina
  // się pod ciężarem i na przeszkodach. Każdy wahacz to osobna swoboda: kąt th (rad, od ustawienia z modelu), prędkość
  // om; moment z sił styku punktów, które na nim wiszą (koła, osie), sprężyna k i tłumienie c. Liczone w małych krokach
  // fizyki; mechanizm (i rysunek) dostaje wynik raz na klatkę.
  zawieszenie() {
    this.zaw = []; this.zawPkt = null;
    const m = this.model, mech = this.mech, spr = w => (m.czesc(w.el) || {}).sprezyna;
    // liczba punktów (kół, belek), które wiszą na każdej luźnej części — od najbliższej takiej części w górę drzewa
    const ws = [], liczba = new Map();
    // wirnik części e: luźna część obracająca się na kołku (nie oś — oś w pętli to zwykle napęd)
    const wir = e => { const w = mech.wirnik(e.id); return w && w.el === e && w.rodzaj === 'obrot' && w.luzny && !spr(w) && !mech.zablokowana(w) ? w : null; };
    const wGore = e => { const byly = new Set(); for (; e && !byly.has(e.id); e = e.rodzic != null ? m.el(e.rodzic) : null) { byly.add(e.id); const w = wir(e); if (w) return w; } return null; };
    for (const [id, l] of this.lokalne) { const w = wGore(m.el(id)); if (w) liczba.set(w, (liczba.get(w) || 0) + l.length); }
    for (const w of mech.wirniki.values()) {   // wahacz (sprężyna w samej belce, bez pętli) jest swobodą sam
      if (w.rodzaj === 'obrot' && spr(w) && !mech.zablokowana(w) && !mech.wPetli(w) && !mech.zespol(w).some(x => x.rodzaj === 'przesuw')) ws.push(w);
    }
    // każdy amortyzator osobno: swobodą jest belka, którą ugina — ta spięta z tłoczyskiem albo ta, na której siedzi
    // cylinder (amortyzator odwrócony); z dwóch bierzemy tę, na której wisi więcej punktów (koło)
    for (const e of m.elementy) {
      const c = m.czesc(e); if (!c || !c.sprezyna || !(c.zaczepy || []).some(z => z.typ === 'prowadnica')) continue;
      const tl = m.elementy.find(x => x.rodzic === e.id && x.typ === 'tloczysko'); if (!tl) continue;
      const kand = [...m.spiecia.filter(x => x.a === tl.id || x.b === tl.id).map(x => m.el(x.a === tl.id ? x.b : x.a)), e.rodzic != null ? m.el(e.rodzic) : null]
        .map(wGore).filter(w => w && mech.wPetli(w) && !ws.includes(w)).sort((p, q) => (liczba.get(q) || 0) - (liczba.get(p) || 0));
      if (kand[0] && liczba.get(kand[0])) ws.push(kand[0]);
    }
    if (!ws.length) return;
    const nalezy = id => { let e = m.el(id); const byly = new Set(); while (e && !byly.has(e.id)) { byly.add(e.id); const w = ws.find(x => x.el === e); if (w) return w; e = e.rodzic != null ? m.el(e.rodzic) : null; } return null; };
    let i = 0, n = 0; for (const l of this.lokalne.values()) n += l.length;
    this.zawPkt = new Array(n).fill(null);
    for (const z of ws) this.zaw.push({ w: z, th: 0, thP: 0, om: 0, I: 1, k: 1, c: 1, pkt: [], k0: mech.wez(z) });
    for (const [id, l] of this.lokalne) { const w = nalezy(id), z = w && this.zaw.find(x => x.w === w); for (let j = 0; j < l.length; j++, i++) if (z) { this.zawPkt[i] = z; z.pkt.push(i); } }
    this.zaw = this.zaw.filter(z => z.pkt.length);
    // sztywność: cały ciężar na ramieniu średniej długości ugina wahacz o ok. 0,3 rad; tłumienie prawie krytyczne
    const P = this.punkty();
    for (const z of this.zaw) {
      let s2 = 0, s1 = 0, r2max = 0; for (const q of z.pkt) { const r = this.ramie(z.w, P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); s2 += r * r; s1 += r; r2max = Math.max(r2max, r * r); }
      // bezwładność nie mniejsza niż tłumienie styku na najdłuższym ramieniu w jednym kroku — inaczej wahacz, na którym
      // zostaje sama ziemia (po podskoku), rozkręca się i maszyna wylatuje (raport pomocnika 4.12.2026)
      z.I = Math.max(s2 / n + 1, C_N * r2max * this.dt); const Lm = s1 / z.pkt.length || 20;
      // amortyzator ma krótki skok: ciężar ugina belkę o połowę mniejszego z dwóch zakresów ruchu (inaczej stoi na dobiciu)
      const zk = mech.wPetli(z.w) ? this.zakres(z.w) : null, ug = zk ? Math.max(0.03, Math.min(0.3, Math.min(zk[0], zk[1]) * Math.PI / 180 / 2)) : 0.3;
      z.k = G * Lm / ug; z.c = 2 * 0.8 * Math.sqrt(z.k * z.I);
    }
  }
  // ile stopni belka pętli z amortyzatorem może się wychylić w każdą stronę (do końca skoku albo przeszkody; do 24°)
  zakres(w) {
    const m = this.model, mech = this.mech, stan = m.elementy.map(e => [e, e.kat, e.suw]), liny = (m.pasy || []).map(p => [p, p.nawin]);
    const wroc = () => { for (const [e, k, s] of stan) { e.kat = k; if (s === undefined) delete e.suw; else e.suw = s; } for (const [p, n] of liny) p.nawin = n; m.zmiana(); };
    const r = [-1, 1].map(s => { let a = 0; while (a < 24 && mech.krec(w, 2 * s)) a += 2; wroc(); return a; });
    return r;
  }
  // odległość punktu modelu od osi obrotu wahacza
  ramie(w, x, y, z) { const d = [x - w.p[0], y - w.p[1], z - w.p[2]], t = d[0] * w.os[0] + d[1] * w.os[1] + d[2] * w.os[2]; return Math.hypot(d[0] - t * w.os[0], d[1] - t * w.os[1], d[2] - t * w.os[2]); }
  // tor wokół miejsca x; true, gdy trzeba go narysować od nowa (maszyna odjechała o pół okna)
  ulozTor(x) {
    const sr = Math.round(x / (OKNO / 2)) * (OKNO / 2); if (sr === this.srodek) return false;
    this.srodek = sr; this.pudla = odcinek(this.tor, sr - OKNO * 1.5, sr + OKNO * 1.5); return true;
  }
  // wysokość toru pod maszyną (najwyższy prostokąt na całą szerokość pod punktem x); −∞ nad dziurą
  poziom(x) { let z = -Infinity; for (const p of this.pudla) if (p.length < 6 && x >= p[0] && x <= p[1]) z = Math.max(z, p[3]); return z; }
  // punkty obrysu całej maszyny w układzie modelu: [x, y, z, x, y, z, …]
  punkty() {
    const u = this.model.uklad(), out = [];
    for (const [id, l] of this.lokalne) { const m = u.get(id).m; for (const p of l) { const q = punkt(m, p); out.push(q[0], q[1], q[2]); } }
    return out;
  }
  // środek (średnia punktów) i promienie bezwładności²: I — pochylenie przód–tył, Ir — przechył na bok
  masa(P) {
    let sx = 0, sy = 0, sz = 0; const n = P.length / 3; for (let i = 0; i < P.length; i += 3) { sx += P[i]; sy += P[i + 1]; sz += P[i + 2]; }
    const cx = sx / n, cy = sy / n, cz = sz / n; let r2 = 0, q2 = 0;
    for (let i = 0; i < P.length; i += 3) { r2 += (P[i] - cx) ** 2 + (P[i + 2] - cz) ** 2; q2 += (P[i + 1] - cy) ** 2 + (P[i + 2] - cz) ** 2; }
    return { cx, cy, cz, I: Math.max(400, r2 / n), Ir: Math.max(400, q2 / n) };
  }
  reset() {
    this.P = this.punkty(); const { cx, cz } = this.masa(this.P);
    let minZ = Infinity; for (let i = 2; i < this.P.length; i += 3) minZ = Math.min(minZ, this.P[i]);
    // maszyna staje tuż nad torem środkiem w x = 0; przechył na bok (zgłoszenie Michała 3.12.2026: przeszkody po
    // lewej i po prawej, zawieszenie) — roll i jego prędkość wr
    this.s = { x: 0, z: (Number.isFinite(minZ) ? cz - minZ : 0) + START, kat: 0, vx: 0, vz: 0, w: 0, roll: 0, wr: 0 };
    this.pchniecie = 0; this.czas = 0; this.stan = null; this.dno = 0; this.znakT = 0; this.znakX = 0; this.ulozTor(0);   // stan: null — jedzie, 'spadla' — wpadła w dziurę, 'utknela' — stoi w miejscu
  }
  // położenie początku układu modelu na torze i pochylenie (dla widoku)
  // obrót bryły: najpierw przechył wokół X (roll), potem pochylenie wokół Y (kat) — w three.js kolejność 'YXZ'
  obroc(x, y, z) { const st = this.s, cr = Math.cos(st.roll), sr = Math.sin(st.roll), c = Math.cos(st.kat), s = Math.sin(st.kat), y1 = y * cr - z * sr, z1 = y * sr + z * cr; return [x * c + z1 * s, y1, -x * s + z1 * c]; }
  poza() { const { cx, cy, cz } = this.masa(this.P), r = this.obroc(cx, cy, cz); return { x: this.s.x - r[0], y: -r[1], z: this.s.z - r[2], kat: this.s.kat, roll: this.s.roll }; }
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
    const { cx, cy, cz, I, Ir } = this.masa(P1), n = Math.max(1, Math.ceil(dt / (this.zaw.length ? this.dt / KROK_ZAW : this.dt))), h = dt / n,   // z zawieszeniem drobniejszy krok (lekki wahacz na sztywnym styku)
      st = this.s;
    // Wydajność (4.12.2026): tylko pudła toru w zasięgu maszyny, a punkt wyżej niż najwyższe z nich nie dotyka toru —
    // te pomijamy bez liczenia (wynik ten sam: takie pary i tak nie dawały styku). Zasięg z zapasem na ruch w tej klatce
    // i na uginanie wahaczy.
    let R2 = 0; for (const Pp of [P0, P1]) for (let i = 0; i < Pp.length; i += 3) R2 = Math.max(R2, (Pp[i] - cx) ** 2 + (Pp[i + 1] - cy) ** 2 + (Pp[i + 2] - cz) ** 2);
    const zasieg = Math.sqrt(R2) * (this.zaw.length ? 3 : 1) + Math.abs(st.vx) * dt * 2 + 400;   // wahacz do 0,8 rad w klatce, odbicie w podkrokach
    const pudla = this.pudla.filter(p => p[1] > st.x - zasieg && p[0] < st.x + zasieg);
    let gora = -Infinity; for (const p of pudla) gora = Math.max(gora, p[3]);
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
      const a = (k + 1) / n, c = Math.cos(st.kat), s = Math.sin(st.kat), cr = Math.cos(st.roll), sr = Math.sin(st.roll);
      let fx = 0, fz = -G, mom = 0, momR = 0;
      const styki = [];
      for (let i = 0; i < P1.length; i += 3) {
        // punkt względem środka masy, w układzie modelu i w świecie (przechył wokół X, potem pochylenie wokół Y)
        let px = P0[i] + (P1[i] - P0[i]) * a, py = P0[i + 1] + (P1[i + 1] - P0[i + 1]) * a, pz = P0[i + 2] + (P1[i + 2] - P0[i + 2]) * a;
        const zw = this.zawPkt && this.zawPkt[i / 3];
        if (zw && zw.th !== zw.thP) { const q = obrotWokol([px, py, pz], zw.w.p, zw.w.os, zw.th - zw.thP); px = q[0]; py = q[1]; pz = q[2]; }
        const mx = px - cx, my = py - cy, mz = pz - cz;
        const y1 = my * cr - mz * sr, z1 = my * sr + mz * cr, rx = mx * c + z1 * s, ry = y1, rz = -mx * s + z1 * c, X = st.x + rx, Y = ry, Z = st.z + rz;
        if (Z >= gora) continue;   // ponad wszystkimi pudłami w zasięgu
        let gl = 0, nx = 0, nz = 1;
        // pudło toru: [x0, x1, z0, z1] na całą szerokość albo [x0, x1, z0, z1, y0, y1] — przeszkoda na części szerokości
        for (const pu of pudla) {
          const [x0, x1, z0, z1] = pu;
          if (X <= x0 || X >= x1 || Z <= z0 || Z >= z1 || (pu.length > 5 && (Y <= pu[4] || Y >= pu[5]))) continue;
          const g = z1 - Z, l = X - x0, p = x1 - X, d = Math.min(g, l, p);   // najkrótsza droga na zewnątrz: w górę albo w bok
          if (d > gl) { gl = d; if (d === g) { nx = 0; nz = 1; } else if (d === l) { nx = -1; nz = 0; } else { nx = 1; nz = 0; } }
        }
        if (gl) styki.push(i, rx, rz, gl, nx, nz, ry, px, py, pz);
      }
      // siły dzielą się na wszystkie punkty styku (inaczej wiele punktów naraz dawałoby za sztywną sprężynę)
      const ile = styki.length / 10;
      for (let q = 0; q < styki.length; q += 10) {
        const i = styki[q], rx = styki[q + 1], rz = styki[q + 2], gl = styki[q + 3], nx = styki[q + 4], nz = styki[q + 5], ry = styki[q + 6];
        // prędkość punktu: ruch bryły (także przechył) + ruch mechanizmu + uginanie wahacza
        let ux = (P1[i] - P0[i]) / dt, uy = 0, uz = (P1[i + 2] - P0[i + 2]) / dt; const zw = this.zawPkt && this.zawPkt[i / 3];
        if (zw) { const o = zw.w.os, d = [styki[q + 7] - zw.w.p[0], styki[q + 8] - zw.w.p[1], styki[q + 9] - zw.w.p[2]]; ux += zw.om * (o[1] * d[2] - o[2] * d[1]); uy = zw.om * (o[2] * d[0] - o[0] * d[2]); uz += zw.om * (o[0] * d[1] - o[1] * d[0]); }
        const uy1 = uy * cr - uz * sr, uz1 = uy * sr + uz * cr, vx = st.vx + st.w * rz + ux * c + uz1 * s, vz = st.vz - st.w * rx + st.wr * ry - ux * s + uz1 * c;
        const vn = vx * nx + vz * nz, tx = nz, tz = -nx, vt = vx * tx + vz * tz;
        const Fn = Math.max(0, (K_N * Math.min(gl, 12) - C_N * vn) / ile);
        // zapadka: w kierunku swobodnym prawie bez tarcia (kółko się toczy), w przeciwnym — pełne tarcie
        let mi = MI; const zd = zap && zap[i / 3]; if (zd) { const dx = zd[0] * c + zd[1] * s, dz = -zd[0] * s + zd[1] * c; if (vt * (dx * tx + dz * tz) > 0) mi = MI * 0.04; }
        const Ft = Math.max(-mi * Fn, Math.min(mi * Fn, -C_T * vt / ile));
        const Fx = Fn * nx + Ft * tx, Fz = Fn * nz + Ft * tz;
        fx += Fx; fz += Fz; mom += Fx * rz - Fz * rx; momR += Fz * ry;
        // moment na wahaczu: siła w układzie modelu (odwrotność pochylenia, potem przechyłu) × ramię od osi wahacza
        if (zw) { const fxm = Fx * c - Fz * s, f1 = Fx * s + Fz * c, fym = f1 * sr, fzm = f1 * cr, o = zw.w.os, d = [styki[q + 7] - zw.w.p[0], styki[q + 8] - zw.w.p[1], styki[q + 9] - zw.w.p[2]];
          zw.tau = (zw.tau || 0) + ((d[1] * fzm - d[2] * fym) * o[0] + (d[2] * fxm - d[0] * fzm) * o[1] + (d[0] * fym - d[1] * fxm) * o[2]); }
      }
      // wahacze: sprężyna i tłumienie, kąt w granicach ±0,4 rad
      for (const z of this.zaw) { z.om = (z.om + h * ((z.tau || 0) - z.k * z.th) / z.I) / (1 + h * z.c / z.I + h * h * z.k / z.I); z.tau = 0; z.th += z.om * h;   // sprężyna i tłumienie liczone niejawnie — stabilne przy każdej sztywności
        if (Math.abs(z.th) > 0.4) { z.th = Math.sign(z.th) * 0.4; z.om = 0; } }
      st.vx += fx * h; st.vz += fz * h; st.w += mom / I * h; st.wr += momR / Ir * h;
      st.w *= 1 - 0.4 * h; st.wr *= 1 - 0.4 * h;   // odrobina tłumienia, żeby maszyna nie kołysała się w nieskończoność
      st.x += st.vx * h; st.z += st.vz * h; st.kat += st.w * h; st.roll += st.wr * h;
    }
    this.P = P1; this.czas += dt;
    // wynik uginania do mechanizmu (rysunek i następna klatka); gdy mechanizm nie pozwala — zostaje, jak był
    if (this.zaw.length) { let zm = false; for (const z of this.zaw) { const d = z.th - z.thP; if (Math.abs(d) < 1e-5) continue; const ok = this.mech.krec(z.w, d * 180 / Math.PI, true); if (ok) zm = true;
      // ugięcie odczytane z mechanizmu: amortyzator na końcu skoku zatrzymuje belkę wcześniej niż granica ±0,4 rad
      const r = ((((this.mech.wez(z.w) - z.k0) % 360) + 540) % 360 - 180) * Math.PI / 180; if (!ok || Math.abs(r - z.th) > 1e-4) z.om = 0; z.th = z.thP = r; } if (zm) this.P = this.punkty(); }
    if (![st.x, st.z, st.kat, st.vx, st.vz, st.w, st.roll, st.wr].every(Number.isFinite)) { this.reset(); return null; }   // coś poszło źle: od nowa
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

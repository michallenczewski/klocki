// Klocki — widok 3D: scena three.js, stół warsztatowy, elementy modelu, kropki wolnych miejsc i nawigacja.
// Widok w milimetrach, oś Z w górę; model jest w jednostkach LDraw (×0,4). Rysuje tylko po zmianie (redraw).
// Nawigacja i kamera z Majstra (MIT); tabela ruchów w ARCHITEKTURA.md.
import * as THREE from './vendor/three.module.js';
import { goraDruku } from './katalog.js';
import { polozenie, STOL } from './druk.js';

const LDU = 0.4, FOV = 35, ROT = 0.006, LIM = 1.55, NEAREST = 8;
const PAD_ROT = 0.6, WHEEL = 0.0018, PINCH = 0.0072;
const AKCENT = '#ff6b1a';
// kolory makiety „Hala”
const COL = {
  // ciemny motyw jaśniejszy (zgłoszenie 3.12.2026: „aż za ciemny”) — części dobrze widać na tle
  dark: { tlo: '#202124', siatka: '#2b2c30', siatka2: '#37383d', tor: '#3e3f46', korpus: '#9c9ca5', nadbudowa: '#b8b8c0', dodatek: '#d4d4da', lego: '#7f8a99', opona: '#4b4b51', felga: '#d4d4da', otwor: '#141416',
    'lacznik-ciemny': '#3a3a40', 'lacznik-jasny': '#aeaeb6', krawedz: '#141416', ostrz: '#ff5a4a', plyta: '#2a2b2f' },
  light: { tlo: '#f3f3f1', siatka: '#e7e7e4', siatka2: '#d9d9d5', tor: '#dcdcd8', korpus: '#a9a9b1', nadbudowa: '#c6c6cc', dodatek: '#e4e4e8', lego: '#8d97a6', opona: '#4a4a50', felga: '#e2e2e6', otwor: '#2a2a2e',
    'lacznik-ciemny': '#38383d', 'lacznik-jasny': '#a2a2aa', krawedz: '#2a2a2e', ostrz: '#e5483a', plyta: '#fbfbfa' },
};

export class Viewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 1, 8000);
    this.cam.up.set(0, 0, 1);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9aa2, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(0.45, -0.6, 0.85); this.scene.add(sun);
    this.content = new THREE.Group(); this.content.scale.setScalar(LDU); this.scene.add(this.content);
    this.znaczniki = new THREE.Group(); this.content.add(this.znaczniki);
    this.duch = new THREE.Group(); this.content.add(this.duch);   // podgląd części przed przypięciem (półprzezroczysta)
    this.pasyG = new THREE.Group(); this.content.add(this.pasyG);   // łańcuchy, gumki, liny z hakami (rysowane z model.pasy)
    this.motyw = 'dark'; this.mat = {}; this.geo = new Map(); this.siatki = []; this.miejsca = []; this.najechane = -1;
    this.stol = this.zrobStol(); this.scene.add(this.stol);
    this.plytaG = new THREE.Group(); this.plytaG.visible = false; this.scene.add(this.plytaG); this.tryb = 'buduj'; this.plyta = this.zrobPlyte();
    this.ray = new THREE.Raycaster();
    this.pending = false; this.frames = 0; this.fitted = false; this.moved = false; this.zoomAim = null; this.onPick = null; this.onHover = null;
    this.theme('dark');
    this.bindInput();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
    const watch = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { this.resize(); watch(); }, { once: true });
    watch();
    canvas.addEventListener('webglcontextrestored', () => this.redraw());
  }

  /* ---------- stół i materiały ---------- */
  zrobStol() {
    const g = new THREE.Group(), h = 512, a = [], b = [];
    for (let i = -h; i <= h; i += 8) (i % 32 ? a : b).push(i, -h, 0, i, h, 0, -h, i, 0, h, i, 0);
    for (const [pts, k] of [[a, 'siatka'], [b, 'siatka2']]) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ depthWrite: false })); l.userData.kolor = k; l.renderOrder = -1; g.add(l);
    }
    return g;
  }
  // płyta drukarki 256 × 256 mm ze środkiem w (0, 0)
  zrobPlyte() {
    const g = new THREE.Group(), h = STOL / 2, a = [], b = [];
    const p = new THREE.Mesh(new THREE.PlaneGeometry(STOL, STOL), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); p.userData.kolor = 'plyta'; p.renderOrder = -3; p.position.z = -0.15; g.add(p);
    for (let i = -h; i <= h; i += 8) (i % 32 ? a : b).push(i, -h, 0, i, h, 0, -h, i, 0, h, i, 0);
    for (const [pts, k] of [[a, 'siatka'], [b, 'siatka2']]) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ depthTest: false, depthWrite: false })); l.userData.kolor = k; l.renderOrder = -2; g.add(l);
    }
    return g;
  }
  // widok płyty: czesci to wynik przygotowania druku ({ druk: { v, t }, sztuki: [{ plyta, x, y, obrot, zaDuza }] })
  pokazPlyte(czesci, nr) {
    const wejscie = this.tryb !== 'druk';
    this.tryb = 'druk'; this.content.visible = false; this.stol.visible = false; this.plytaG.visible = true;
    this.plytaG.clear(); this.plytaG.add(this.plyta);
    let wys = 20;
    for (const c of czesci) {
      if (!c._geo) { c._geo = new THREE.BufferGeometry(); c._geo.setAttribute('position', new THREE.BufferAttribute(c.druk.v, 3)); c._geo.setIndex(new THREE.BufferAttribute(c.druk.t, 1)); c._lin = new THREE.EdgesGeometry(c._geo, 25); }
      for (const s of c.sztuki) {
        if (s.plyta !== nr) continue;
        const stan = s.zaDuza ? 'ostrzezenie' : 'zwykly', g = new THREE.Group();
        g.add(new THREE.Mesh(c._geo, this.material(c.lacznik ? 'lacznik-jasny' : 'korpus', stan)), new THREE.LineSegments(c._lin, this.material('krawedz', stan)));
        g.matrixAutoUpdate = false; g.matrix.fromArray(polozenie(s)); this.plytaG.add(g); wys = Math.max(wys, c.druk.sz);
      }
    }
    this._boxDruk = new THREE.Box3(new THREE.Vector3(-STOL / 2, -STOL / 2, 0), new THREE.Vector3(STOL / 2, STOL / 2, wys));
    if (wejscie) { this._widokBuduj = { p: this.cam.position.clone(), q: this.cam.quaternion.clone(), moved: this.moved }; this.look(new THREE.Vector3(-0.35, 0.75, -1).normalize()); this.fit(); }
    this.redraw();
  }
  zwolnijPlyte(czesci) { for (const c of czesci || []) { if (c._geo) { c._geo.dispose(); c._lin.dispose(); c._geo = c._lin = null; } } }
  material(rola, stan) {
    const k = rola + '|' + stan;
    if (!this.mat[k]) {
      this.mat[k] = rola === 'krawedz' ? new THREE.LineBasicMaterial({ transparent: true, opacity: stan === 'zwykly' ? 0.5 : 1 })
        : rola === 'otwor' ? new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
        : rola === 'duch' ? new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false, color: AKCENT })   // podgląd: płaski, wyraźny kolor akcentu
        : new THREE.MeshLambertMaterial({ flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      this.mat[k].userData = { rola, stan };
      this.kolory(this.mat[k]);
    }
    return this.mat[k];
  }
  kolory(m) {
    const C = COL[this.motyw], { rola, stan } = m.userData;
    if (rola === 'duch') return;   // podgląd ma zawsze kolor akcentu
    if (rola === 'krawedz') m.color.set(stan === 'zaznaczony' ? AKCENT : stan === 'ostrzezenie' ? C.ostrz : C.krawedz);
    else if (rola === 'otwor') m.color.set(C.otwor);
    else { m.color.set(C[rola] || C.korpus); m.emissive.set(stan === 'zaznaczony' ? '#6b2a06' : stan === 'ostrzezenie' ? '#5a0f0a' : '#000000'); }
  }
  theme(name) {
    this.motyw = name; const C = COL[name];
    this.scene.background = new THREE.Color(C.tlo);
    for (const l of [...this.stol.children, ...this.plyta.children]) l.material.color.set(C[l.userData.kolor]);
    for (const m of Object.values(this.mat)) this.kolory(m);
    if (this.tor && this._pudla) this.pokazTor(this._pudla);   // tor z klocków w kolorach nowego motywu
    this.redraw();
  }

  /* ---------- bryły ---------- */
  // geometria jednej prostej bryły (jednostki LDraw, układ części)
  prosta(b) {
    let g;
    if (b.ksztalt === 'prostopadloscian') g = new THREE.BoxGeometry(...b.rozmiar);
    else if (b.ksztalt === 'walec') {
      g = new THREE.CylinderGeometry(b.r2 === undefined ? b.r : b.r2, b.r, b.h, b.segmenty);
      if (b.os === 'z') g.rotateX(Math.PI / 2); else if (b.os === 'x') g.rotateZ(-Math.PI / 2);
    } else if (b.ksztalt === 'kula') { g = new THREE.SphereGeometry(b.r, b.segmenty, Math.round(b.segmenty / 2));
    } else if (b.ksztalt === 'profil') g = profil(b.punkty, b.grubosc, b.os);
    g.applyMatrix4(new THREE.Matrix4().fromArray(b.macierz));
    return g;
  }
  // siatki elementu: [{ geo, rola, krawedzie }]; wspólne dla elementów o tych samych parametrach
  ksztalt(model, el) {
    const c = model.czesc(el), par = model.parametry(el);
    // prawdziwa bryła z wątku, gdy już jest; inaczej szybki podgląd z prostych kształtów
    const kb = this.bryly && !c.lacznik ? this.bryly.klucz(el.typ, par) : null;
    const pelna = kb ? this.bryly.wez(kb, () => ({ prymitywy: model.bryla(el), zaczepy: model.zaczepy(el), gora: c.pochodzenie === 'lego' ? null : goraDruku(c) })) : null;
    const klucz = (pelna ? 'B' : 'P') + (kb || el.typ + JSON.stringify(par));
    if (this.geo.has(klucz)) return this.geo.get(klucz);
    const out = [];
    if (pelna) {
      for (const r of pelna.role) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.v, 3)); g.setIndex(new THREE.BufferAttribute(r.t, 1));
        out.push({ geo: g, rola: r.rola, krawedzie: r.rola !== 'otwor' });
      }
      return this.zapamietaj(klucz, out);
    }
    if (el.typ === 'os') {
      const L = model.parametry(el).dlugosc * 20, s = new THREE.Shape();
      // przekrój osi Technic: krzyż 4,8 × 1,8 mm
      const a = 6, t = 2.25; s.moveTo(-a, -t); s.lineTo(-t, -t); s.lineTo(-t, -a); s.lineTo(t, -a); s.lineTo(t, -t); s.lineTo(a, -t); s.lineTo(a, t); s.lineTo(t, t); s.lineTo(t, a); s.lineTo(-t, a); s.lineTo(-t, t); s.lineTo(-a, t);
      const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2); g.rotateX(Math.PI / 2);
      out.push({ geo: g, rola: 'lacznik-jasny' });
    } else if (el.typ === 'kolek-tarcie' || el.typ === 'kolek-bez-tarcia') {
      const g = new THREE.CylinderGeometry(6, 6, 39, 24); g.rotateX(Math.PI / 2);
      const k = new THREE.CylinderGeometry(7.75, 7.75, 1.6, 24); k.rotateX(Math.PI / 2);
      const rola = el.typ === 'kolek-tarcie' ? 'lacznik-ciemny' : 'lacznik-jasny';
      out.push({ geo: g, rola }, { geo: k, rola });
    } else {
      for (const b of model.bryla(el)) { const g = this.prosta(b); out.push({ geo: g, rola: b.rola, krawedzie: b.rola !== 'otwor' }); }
      const o = otwory(model.zaczepy(el)); if (o) out.push({ geo: o, rola: 'otwor' });
    }
    return this.zapamietaj(klucz, out);
  }
  zapamietaj(klucz, out) {
    for (const x of out) { x.geo.computeBoundingBox(); if (x.krawedzie) x.lin = new THREE.EdgesGeometry(x.geo, 25); }
    this.geo.set(klucz, out); return out;
  }

  // pokazuje model; zaz — id zaznaczonego elementu; miejsca — wolne miejsca dla części „w ręce”
  // opcje: wybrane (Set id: podświetlone jak zaznaczenie), zle (Set id: na czerwono), stoj (bez ustawiania na stole
  // i bez kadrowania — podczas kręcenia mechanizmem)
  pokaz(model, zaz, miejsca = [], opcje = {}) {
    if (this.tryb === 'druk') {   // powrót z widoku płyty: kamera wraca tam, gdzie była
      this.tryb = 'buduj'; this.content.visible = true; this.stol.visible = true; this.plytaG.visible = false; this.plytaG.clear();
      const w = this._widokBuduj; if (w) { this.cam.position.copy(w.p); this.cam.quaternion.copy(w.q); this.cam.updateMatrixWorld(); this.moved = w.moved; }
    }
    this.duch.clear(); this.rysujPasy(model);
    // pamięć kształtów czyścimy, gdy urosła; grupy, które z niej korzystały, zbudują się niżej od nowa (inne kształty)
    if (this.geo.size > 200) { for (const v of this.geo.values()) for (const x of v) { x.geo.dispose(); if (x.lin) x.lin.dispose(); } this.geo.clear(); }
    // Wydajność (4.12.2026): grupa elementu zostaje między klatkami, dopóki ma ten sam kształt i stan — w ruchu (kręcenie,
    // jazda) zmienia się tylko jej położenie. Dawniej co klatkę powstawały od nowa wszystkie siatki maszyny.
    const u = model.uklad(), z = zaz != null && model.el(zaz), wyb = opcje.wybrane || new Set(z ? [z.id, z.para] : []), zle = opcje.zle;
    const stare = this.grupy || new Map(), nowe = new Map(); this.siatki = [];
    for (const el of model.elementy) {
      const u1 = u.get(el.id), stan = wyb.has(el.id) ? 'zaznaczony' : u1.ostrzezenia.length || (zle && zle.has(el.id)) ? 'ostrzezenie' : 'zwykly', ks = this.ksztalt(model, el);
      let g = stare.get(el.id);
      if (g && (g.userData.ks !== ks || g.userData.stan !== stan)) { this.content.remove(g); g = null; }
      if (!g) {
        g = new THREE.Group();
        for (const x of ks) {
          const m = new THREE.Mesh(x.geo, this.material(x.rola, x.rola === 'otwor' ? 'zwykly' : stan)); m.userData.el = el.id; g.add(m);
          if (x.lin) g.add(new THREE.LineSegments(x.lin, this.material('krawedz', stan)));
        }
        g.matrixAutoUpdate = false; g.userData = { el: el.id, ks, stan }; this.content.add(g);
      }
      g.matrix.fromArray(u1.m); g.matrixWorldNeedsUpdate = true;
      stare.delete(el.id); nowe.set(el.id, g); this.siatki.push(g);
    }
    for (const g of stare.values()) this.content.remove(g);   // elementy, których już nie ma
    this.grupy = nowe;
    // jazda po torze: maszyna stoi tam, gdzie postawiła ją fizyka (położenie i pochylenie), kamera jedzie za nią
    if (opcje.poza) {
      // kamera trzyma maszynę w środku: jedzie za nią w poziomie i w pionie (schody)
      const p = opcje.poza; if (![p.x, p.z, p.kat].every(Number.isFinite)) { this.redraw(); return; }   // zepsuta fizyka nie zabiera kamery
      const x = p.x * LDU, z = p.z * LDU; if (this._jazdaX !== undefined && !opcje.bezKamery) { this.cam.position.x += x - this._jazdaX; this.cam.position.z += z - this._jazdaZ; }
      this._jazdaX = x; this._jazdaZ = z; this.content.position.set(x, (p.y || 0) * LDU, z); this.content.rotation.order = 'YXZ'; this.content.rotation.set(p.roll || 0, p.kat, 0);   // przechył na bok, potem pochylenie
      this.animujTor(); this.content.updateMatrixWorld(true); this.ustawMiejsca(model, []); this._box = null; this.redraw(); return;
    }
    if (this._jazdaX !== undefined) { this._jazdaX = undefined; this.content.position.set(0, 0, 0); this.content.rotation.order = 'XYZ'; this.content.rotation.set(0, 0, 0); }
    if (opcje.stoj) { this.content.updateMatrixWorld(true); this.ustawMiejsca(model, miejsca); this.redraw(); return; }
    // model stoi na stole: najniższy punkt na wysokości blatu
    this.content.position.z = 0; this.content.updateMatrixWorld(true);
    const box = new THREE.Box3(); for (const g of this.siatki) box.expandByObject(g);
    if (!box.isEmpty()) this.content.position.z = -box.min.z;
    this.ustawMiejsca(model, miejsca);
    this._box = null;
    // maszyna zostaje w środku widoku: gdy urosła albo się przesunęła, kamera idzie za jej środkiem (kąt i odległość zostają)
    const sr = model.elementy.length ? this.bounds().getCenter(new THREE.Vector3()) : null;
    if (this.moved && sr && this._srodek) { this.cam.position.add(sr.clone().sub(this._srodek)); this.cam.updateMatrixWorld(); }
    this._srodek = sr;
    if (!this.moved) this.fit(!this.fitted && model.elementy.length > 0);
    if (model.elementy.length) this.fitted = true;
    this.redraw();
  }
  ustawMiejsca(model, miejsca) {
    const podpis = l => (l || []).map(x => x.el.id + '|' + x.z.id + '|' + (x.strona || 0)).join(';'), bylo = this.najechane, tesame = this.miejsca === miejsca || podpis(this.miejsca) === podpis(miejsca);
    this.znaczniki.clear(); this.miejsca = miejsca; this.najechane = -1;
    if (!this._kropka) { this._kropka = new THREE.SphereGeometry(5, 20, 14); this._mk = new THREE.MeshBasicMaterial({ color: AKCENT }); }
    miejsca.forEach((x, i) => {
      // otwór przelotowy: kropka na wskazanym końcu albo (dla osi) na obu; miejsce na osi: większa kropka na osi
      const w = model.wSwiecie(x.el, x.z), naOsi = x.z.typ === 'os', boki = x.strona ? [x.strona] : x.z.przelotowy ? [1, -1] : [1];
      for (const s of boki) {
        const d = naOsi ? 0 : x.z.przelotowy ? x.z.dlugosc / 2 + 4 : 4, k = new THREE.Mesh(this._kropka, this._mk);
        k.position.set(w.p[0] + s * w.n[0] * d, w.p[1] + s * w.n[1] * d, w.p[2] + s * w.n[2] * d); k.userData.miejsce = i; k.userData.skala = naOsi ? 1.7 : 1; k.scale.setScalar(k.userData.skala);
        this.znaczniki.add(k);
      }
    });
    // model przerysowany (np. doszły bryły), a kursor dalej stoi na tym samym miejscu: podgląd części zostaje
    if (bylo >= 0 && tesame && bylo < (miejsca || []).length) this.podswietl(bylo);
    this.redraw();
  }
  // Tor do jazdy (Michał, 3–4.12.2026: „cały tor z klocków LEGO”, płynne budowanie, zabawne elementy przy drodze).
  // Pudła z fizyki: [x0, x1, z0, z1] na całą szerokość albo [x0, x1, z0, z1, y0, y1] na część. Rysujemy je jako
  // płytki i klocki LEGO z wypustkami w rastrze 8 mm.
  // Tor układa się z małych płytek 8 × 8 wypustek (Michał, 4.12.2026: „dużo ładniej z dużo mniejszych kawałków”), w
  // stałej siatce, więc płytka pojawia się i znika zawsze w tym samym miejscu. Nowe płytki wyrastają z dołu jedna po
  // drugiej, od strony gotowego toru (animujTor). Wszystkie płytki to jedna siatka powielona (InstancedMesh), a wypustki
  // druga — dwa rysowania na cały tor, niezależnie od liczby płytek; płytki dzieli wąska szczelina zamiast obrysu.
  // Tor ma 44,8 cm szerokości (7 płytek). Przy jego brzegu (17,5 cm od środka, poza kołami maszyn) czasem stoi coś
  // z klocków (kaktus, latarnia, drzewko, pachołek, znak) — tylko dla oka, fizyka tego nie widzi.
  pokazTor(pudla) {
    this.stol.visible = !pudla && this.tryb !== 'druk';
    if (!pudla) { this.usunTor(); this.redraw(); return; }
    this._pudla = pudla;
    if (this.tor && this._torMotyw !== this.motyw) this.usunTor();   // nowy motyw: kolory od nowa
    if (!this.tor) { this.tor = new THREE.Group(); this.scene.add(this.tor); this.torKafle = new Map(); this._torMotyw = this.motyw; }
    const KAF = 160, SZ = 448, Y1 = SZ / 2 / LDU, DNO = -200, KR = 20, PL = 640, teraz = performance.now(), ciemny = this.motyw !== 'light';
    const SZARY = ciemny ? 0x63666c : 0xa0a5a9, KOLORY = [0xc91a09, 0x0055bf, 0xf2cd37, 0x237841, 0xfe8a18, ciemny ? 0xc9c9cc : 0xf4f4f4], hash = n => { let h = Math.imul(n | 0, 2654435761) >>> 0; h = (h ^ (h >>> 15)) >>> 0; return h; };   // zawsze ≥ 0 (recenzja 4.12.2026: ujemne dawały białe klocki)
    const kafle = new Map(), dodaj = (k, opis) => kafle.set(k, opis);
    // podział przedziału [a, b] liniami siatki co KAF
    const tnij = (a, b) => { const out = []; let p = a; for (let g = Math.floor(a / KAF) * KAF + KAF; g < b; g += KAF) { out.push([p, g]); p = g; } out.push([p, b]); return out; };
    const wiersze = Array.from({ length: Math.round(2 * Y1 / KAF) }, (_, k) => [-Y1 + k * KAF, -Y1 + (k + 1) * KAF]);   // 7 płytek w poprzek
    // płytki na całą szerokość: przedziały między wszystkimi krawędziami pudeł, pocięte siatką wzdłuż i w poprzek
    const pelne = pudla.filter(p => p.length < 6), lo = Math.min(...pelne.map(p => p[0])), hi = Math.max(...pelne.map(p => p[1]));
    const xs = [...new Set(pelne.flatMap(p => [p[0], p[1]]))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) {
      const sr = (xs[i] + xs[i + 1]) / 2; let wierzch = null;
      for (const p of pelne) if (sr > p[0] && sr < p[1] && (!wierzch || p[3] > wierzch[3])) wierzch = p;
      if (!wierzch) continue;
      // przeszkoda (pudło od z ≥ 0) to kolorowy klocek na szarej płytce; ziemia (schody, dziury) — szara aż do spodu
      const przeszkoda = wierzch[2] >= 0; let pod = null; if (przeszkoda) for (const p of pelne) if (p !== wierzch && sr > p[0] && sr < p[1] && p[2] < 0 && (!pod || p[3] > pod[3])) pod = p;
      const kolorP = KOLORY[hash(Math.round(wierzch[0] / KR)) % KOLORY.length];
      for (const [x0, x1] of tnij(xs[i], xs[i + 1])) for (const [y0, y1] of wiersze) {
        const szary = { kolor: SZARY, jasn: 0.94 + (hash(Math.round(x0 / KAF) * 31 + Math.round(y0 / KAF)) % 13) / 100 };   // płytki odrobinę różnią się jasnością
        if (!przeszkoda || pod) dodaj('p' + x0 + '|' + x1 + '|' + y0 + '|' + (przeszkoda ? pod[3] : wierzch[3]), { x0, x1, y0, y1, z0: DNO, z1: przeszkoda ? pod[3] : wierzch[3], ...szary });
        if (przeszkoda) dodaj('k' + x0 + '|' + x1 + '|' + y0 + '|' + wierzch[3], { x0, x1, y0, y1, z0: wierzch[2], z1: wierzch[3], kolor: kolorP, jasn: 1 });
      }
    }
    // na części szerokości: kolorowe klocki (w całości), tylko te, które w całości leżą na torze — znikają i pojawiają
    // się razem z nim (Michał, 4.12.2026: klocek wisiał za końcem toru)
    for (const p of pudla.filter(p => p.length > 5 && p[0] >= lo && p[1] <= hi)) dodaj('c' + p.join('|'), { x0: p[0], x1: p[1], z0: p[2], z1: p[3], y0: Math.max(p[4], -Y1), y1: Math.min(p[5], Y1), kolor: KOLORY[hash(Math.round(p[0] / KR) + 7) % KOLORY.length], jasn: 1 });
    // przy drodze: co kilka płyt jakiś element z klocków, raz po lewej, raz po prawej
    for (let c = Math.floor(lo / PL); c * PL < hi; c++) { const h = hash(c + 1000); if (h % 3) continue; const x = c * PL + 200 + (h >>> 4) % 240; let zz = -Infinity; for (const p of pelne) if (x >= p[0] && x <= p[1] && p[2] < 0) zz = Math.max(zz, p[3]); if (zz === -Infinity) continue;   // nad dziurą nic nie stoi
      dodaj('d' + c + '|' + zz, { ozdoba: ['kaktus', 'latarnia', 'drzewko', 'pachołek', 'znak'][h % 5], x, x0: x, x1: x, z: zz, y: (h >>> 9) & 1 ? 1 : -1, kolor: 0 }); }

    // co zostaje, co znika, co dochodzi: nowe płytki rosną po kolei od strony toru, który już stoi
    // komórka siatki płytki: płytka przy brzegu okna toru zmienia długość, gdy okno się przesuwa — w tej samej komórce,
    // na tej samej wysokości stoi dalej, bez wyrastania od nowa (recenzja 4.12.2026)
    const komorka = (k, o) => k[0] + Math.floor((o.x0 + o.x1) / 2 / KAF) + '|' + o.y0 + '|' + o.z1;
    // Znikanie też po kawałeczku (Michał, 4.12.2026): płytka spoza okna nie znika od razu, tylko opada i maleje, od
    // najdalszej od toru, który zostaje (o.zn — chwila początku znikania); zniknięte (o.martwy) usuwamy przy następnym razie.
    const stare = this.torKafle, staly = new Set(), noweKom = new Set(), zostaja = [];
    for (const [k, o] of kafle) if (!stare.has(k)) noweKom.add(komorka(k, o));
    for (const [k, o] of stare) {
      if (o.martwy) { this.usunKafel(k, o); continue; }
      if (kafle.has(k)) { o.zn = 0; zostaja.push(o); continue; }   // (znikająca, która wraca, od razu stoi)
      if (!o.g && !o.ur && !o.zn && noweKom.has(komorka(k, o.opis))) { staly.add(komorka(k, o.opis)); this.usunKafel(k, o); continue; }   // ta sama komórka zostaje
      if (o.ur && o.ur > teraz) { this.usunKafel(k, o); continue; }   // jeszcze nie wyrosła — po prostu jej nie ma
      if (!o.zn) o.zn = -1;   // do znikania (chwila niżej)
    }
    let ex0 = Infinity, ex1 = -Infinity; for (const o of zostaja) if (!o.opis.ozdoba) { ex0 = Math.min(ex0, o.opis.x0); ex1 = Math.max(ex1, o.opis.x1); }
    for (const o of stare.values()) if (o.zn === -1) {
      const sx = (o.opis.x0 + o.opis.x1) / 2, d = !Number.isFinite(ex0) ? 0 : sx > ex1 ? sx - ex1 : sx < ex0 ? ex0 - sx : 0, kloc = o.opis.z0 >= 0;
      o.zn = teraz + Math.max(0, 700 - d * 0.7) + ((o.opis.y0 || 0) + Y1) / KAF * 30 + hash(Math.round(sx) + Math.round(o.opis.y0 || 0) * 7) % 60 - (kloc ? 250 : 0);   // najpierw najdalsze; klocki przeszkód przed płytkami
    }
    const pierwszy = !zostaja.length || !Number.isFinite(ex0);   // nic z toru nie zostało: cały od razu
    for (const [k, opis] of kafle) {
      if (stare.has(k)) continue;
      // klocek przeszkody spada na gotowe płytki: liczymy od jego dalszego końca i dokładamy chwilę
      const sx = (opis.x0 + opis.x1) / 2, kloc = k[0] === 'c' || k[0] === 'k', dx = kloc ? (sx > ex1 ? opis.x1 : opis.x0) : sx;
      const d = pierwszy ? 0 : dx > ex1 ? dx - ex1 : dx < ex0 ? ex0 - dx : 0;
      const op = d * 0.7 + ((opis.y0 || 0) + Y1) / KAF * 30 + hash(Math.round(sx) + Math.round(opis.y0 || 0) * 7) % 60 + (kloc && d ? 250 : 0);   // ms: dalej od toru — później
      const o = { opis, ur: pierwszy || (!opis.ozdoba && staly.has(komorka(k, opis))) ? 0 : teraz + op };
      if (opis.ozdoba) { o.g = this.ozdoba(opis, ciemny); this.tor.add(o.g); }
      stare.set(k, o);
    }
    this.ulozTor(); this._torRosnie = this.animujTor(); this.redraw();
  }
  usunKafel(k, o) {
    if (o.g) { this.tor.remove(o.g); o.g.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); }
    this.torKafle.delete(k);
  }
  // płytki i wypustki toru do dwóch siatek powielonych (InstancedMesh); wołane, gdy tor się zmienił
  ulozTor() {
    const kafle = [...this.torKafle.values()].filter(o => !o.opis.ozdoba), KR = 20;
    // wypustki: w rastrze 8 mm, tylko tam, gdzie mieszczą się całe
    let ileW = 0;
    for (const o of kafle) { const p = o.opis, xs = [], ys = [];
      for (let x = Math.ceil((p.x0 + 6) / KR - 0.5) * KR + KR / 2; x + 6 <= p.x1; x += KR) if (x - 6 >= p.x0) xs.push(x);
      for (let y = Math.ceil((p.y0 + 6) / KR - 0.5) * KR + KR / 2; y + 6 <= p.y1; y += KR) if (y - 6 >= p.y0) ys.push(y);
      o.w0 = ileW; o.xs = xs; o.ys = ys; ileW += xs.length * ys.length; }
    const siatka = (stara, geo, n, mat) => {
      if (stara && stara.instanceMatrix.count >= n) { stara.count = n; return stara; }
      if (stara) { this.tor.remove(stara); stara.dispose(); }
      const m = new THREE.InstancedMesh(geo, mat, Math.ceil(n * 1.3) + 16); m.count = n; m.frustumCulled = false; this.tor.add(m); return m;
    };
    if (!this._torMat) this._torMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    if (!Viewer.kostka) Viewer.kostka = new THREE.BoxGeometry(1, 1, 1);
    if (!Viewer.wypustka) Viewer.wypustka = new THREE.CylinderGeometry(2.4, 2.4, 1.8, 14).rotateX(Math.PI / 2);
    this._torP = siatka(this._torP, Viewer.kostka, kafle.length, this._torMat);
    this._torW = siatka(this._torW, Viewer.wypustka, ileW, this._torMat);
    const c = new THREE.Color();
    kafle.forEach((o, i) => { o.i = i; c.set(o.opis.kolor).multiplyScalar(o.opis.jasn || 1); this._torP.setColorAt(i, c); for (let j = 0; j < o.xs.length * o.ys.length; j++) this._torW.setColorAt(o.w0 + j, c); this.ustawKafel(o, 1); });
    for (const m of [this._torP, this._torW]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    this._torLista = kafle;
  }
  // położenie płytki i jej wypustek; e — postęp wyrastania (0 — jeszcze jej nie ma, 1 — stoi)
  ustawKafel(o, e) {
    const p = o.opis, M = Viewer._m || (Viewer._m = new THREE.Matrix4()), GAP = 0.5;   // szczelina między płytkami (mm)
    const dz = -40 * (1 - e), w = (p.x1 - p.x0) * LDU - GAP, d = (p.y1 - p.y0) * LDU - GAP, h = (p.z1 - p.z0) * LDU, s = e > 0 ? 1 : 0;
    M.makeScale(Math.max(0.01, w) * s, Math.max(0.01, d) * s, h * s).setPosition((p.x0 + p.x1) / 2 * LDU, (p.y0 + p.y1) / 2 * LDU, (p.z0 + p.z1) / 2 * LDU + dz);
    this._torP.setMatrixAt(o.i, M);
    let j = o.w0; for (const x of o.xs) for (const y of o.ys) { M.makeScale(s, s, s).setPosition(x * LDU, y * LDU, p.z1 * LDU + 0.9 + dz); this._torW.setMatrixAt(j++, M); }
  }
  usunTor() {
    if (!this.tor) return;
    this.scene.remove(this.tor);
    this.tor.traverse(o => { if (o.isInstancedMesh) { o.dispose(); return; } if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== this._torMat) o.material.dispose(); });
    this.tor = null; this.torKafle = null; this._torP = this._torW = null; this._torLista = null;
  }
  // zabawny element przy brzegu toru, złożony z prostych klocków (mm); fizyka go nie widzi
  ozdoba(o, ciemny) {
    const g = new THREE.Group(), K = (c, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, y, z + sz / 2); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 }))); g.add(m); return m; };
    const W = (c, x, y, z, r, h) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, y, z + h / 2); g.add(m); return m; };
    const ZIEL = 0x237841, SZ = ciemny ? 0x8a8d93 : 0x6c6e68;
    if (o.ozdoba === 'kaktus') { K(ZIEL, 0, 0, 0, 16, 16, 48); K(ZIEL, 12, 0, 18, 8, 8, 8); K(ZIEL, 12, 0, 26, 8, 8, 14); K(ZIEL, -12, 0, 10, 8, 8, 8); K(ZIEL, -12, 0, 18, 8, 8, 12); W(0xfe8a18, 0, 0, 48, 3, 4); }
    else if (o.ozdoba === 'latarnia') { K(SZ, 0, 0, 0, 16, 16, 3.2); W(SZ, 0, 0, 3.2, 2.4, 70); K(SZ, 6, 0, 70, 20, 6, 3.2); K(0xf2cd37, 14, 0, 63, 8, 8, 7); K(0x1b2a34, 14, 0, 70.2, 10, 10, 3.2); }
    else if (o.ozdoba === 'drzewko') { K(0x6b3f23, 0, 0, 0, 8, 8, 28); for (let i = 0; i < 4; i++) K(ZIEL, 0, 0, 22 + i * 7, 40 - i * 9, 40 - i * 9, 7); }
    else if (o.ozdoba === 'pachołek') { K(SZ, 0, 0, 0, 20, 20, 3.2); const s = new THREE.Mesh(new THREE.ConeGeometry(8, 26, 20).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xfe8a18 })); s.position.set(0, 0, 16.2); g.add(s); W(0xf4f4f4, 0, 0, 10, 5.6, 4); }
    else { W(SZ, 0, 0, 0, 2.4, 56); const t = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 3, 24), new THREE.MeshLambertMaterial({ color: 0xc91a09 })); t.position.set(0, 0, 56); g.add(t); const p = new THREE.Mesh(new THREE.BoxGeometry(18, 4, 4), new THREE.MeshLambertMaterial({ color: 0xf4f4f4 })); p.position.set(0, -1.6, 56); g.add(p); }
    g.position.set(o.x * LDU, o.y * 175, (o.z || 0) * LDU); g.userData.ozdoba = true; g.userData.z0 = (o.z || 0) * LDU; return g;
  }
  // nowe płytki i ozdoby wyrastają z dołu przez ok. 0,4 s, każda od swojej chwili (wołane przy każdej klatce jazdy)
  animujTor() {
    if (!this.torKafle) return false; const t = performance.now(); let dalej = false, zm = false;
    for (const o of this.torKafle.values()) {
      if (o.zn > 0 && !o.martwy) {   // znika: opada i maleje
        const f = Math.max(0, Math.min(1, (t - o.zn) / 400)), e2 = 1 - f * f;
        if (o.g) { o.g.position.z = (o.g.userData.z0 || 0) - 40 * f * f; o.g.scale.setScalar(Math.max(0.01, e2)); o.g.visible = f < 1; }
        else if (o.i !== undefined && this._torP) { this.ustawKafel(o, f >= 1 ? 0 : 1 - f * f); zm = true; }
        if (f >= 1) o.martwy = true; else dalej = true;
        continue;
      }
      if (!o.ur) continue;
      const f = Math.max(0, Math.min(1, (t - o.ur) / 400)), e = f > 0 ? 1 - (1 - f) ** 3 : 0;
      if (o.g) { o.g.visible = f > 0; o.g.position.z = (o.g.userData.z0 || 0) - 40 * (1 - e); o.g.scale.setScalar(Math.max(0.01, e)); if (f >= 1) { o.g.position.z = o.g.userData.z0 || 0; o.g.scale.setScalar(1); } }
      else if (o.i !== undefined && this._torP) { this.ustawKafel(o, e); zm = true; }
      if (f >= 1) o.ur = 0; else dalej = true;
    }
    if (zm) for (const m of [this._torP, this._torW]) m.instanceMatrix.needsUpdate = true;
    this._torRosnie = dalej; return dalej;
  }
  // odsuwa kamerę od tego, na co patrzy (k > 1 — dalej)
  oddal(k) { const c = this.bounds().getCenter(new THREE.Vector3()), d = this.cam.position.clone().sub(c); this.cam.position.copy(c).addScaledVector(d, k); this.cam.updateMatrixWorld(); this.redraw(); }
  // punkt modelu (jednostki LDraw) na ekranie, w pikselach
  naEkran(p) { const v = new THREE.Vector3(...p).applyMatrix4(this.content.matrixWorld).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  // Łańcuch i gumka: pętla po obwodach dwóch kół (otoczka wypukła punktów na obu okręgach), lina: od obwodu bębna pionowo
  // w dół, na końcu hak. Rysowane w układzie modelu, razem z maszyną.
  // Wydajność (4.12.2026): pasy budujemy od nowa tylko wtedy, gdy zmieniło się położenie kół (albo motyw), a materiały
  // zostają na stałe — dawniej co klatkę powstawał nowy materiał i karta graficzna za każdym razem przygotowywała
  // rysowanie od początku.
  rysujPasy(model) {
    const pasy = model && model.pasy || [], r = v => Math.round(v * 10) / 10;
    const podpis = this.motyw + ';' + pasy.map(p => { const a = model.el(p.a), b = p.b != null && model.el(p.b), A = a && model.osPasa(a), B = b && model.osPasa(b);
      return [p.rodzaj, ...(A ? [...A.c, ...A.n, A.r].map(r) : []), ...(B ? [...B.c, B.r].map(r) : []), p.rodzaj === 'lina' && a ? r(model.dlugoscLiny(p)) : ''].join(','); }).join(';');
    if (podpis === this._pasyPodpis) return; this._pasyPodpis = podpis;
    for (const o of this.pasyG.children) o.traverse(x => { if (x.geometry) x.geometry.dispose(); });
    this.pasyG.clear(); if (!pasy.length) return;
    const C = COL[this.motyw] || COL.dark, V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    const matP = this._matPasy || (this._matPasy = new Map()), mat = kolor => { const k = String(kolor); if (!matP.has(k)) matP.set(k, new THREE.MeshLambertMaterial({ color: kolor })); return matP.get(k); };
    for (const p of model.pasy) {
      const a = model.el(p.a); if (!a) continue; const A = model.osPasa(a), n = V3(A.n).normalize();
      if (p.rodzaj === 'lina') {
        const z = new THREE.Vector3(0, 0, 1); let h = new THREE.Vector3().crossVectors(n, z); if (h.length() < 0.1) h = new THREE.Vector3(1, 0, 0); h.normalize();
        const L = Math.max(12, model.dlugoscLiny(p)), gora = V3(A.c).addScaledVector(h, A.r), dol = gora.clone().addScaledVector(z, -L);
        const lina = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(gora, dol), 2, 1.4, 8, false), mat('#d9c9a3')); this.pasyG.add(lina);
        const hak = new THREE.Group(), mh = mat(C['lacznik-ciemny']);
        const kula = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), mh); kula.position.copy(dol); hak.add(kula);
        const luk = new THREE.Mesh(new THREE.TorusGeometry(7, 2.2, 8, 20, Math.PI * 1.4), mh); luk.position.copy(dol).addScaledVector(z, -12); luk.rotation.set(Math.PI / 2, 0, Math.atan2(h.y, h.x)); hak.add(luk);
        this.pasyG.add(hak); continue;
      }
      const b = model.el(p.b); if (!b) continue; const B = model.osPasa(b);
      // płaszczyzna pasa: oś u od a do b, v prostopadle (w płaszczyźnie kół); punkty na obu okręgach → otoczka wypukła
      const ca = V3(A.c), cb = V3(B.c), u = cb.clone().sub(ca); u.addScaledVector(n, -u.dot(n)); if (u.length() < 1) continue; u.normalize(); const v = new THREE.Vector3().crossVectors(n, u);
      const gr = p.rodzaj === 'lancuch' ? 2.5 : 1.6, pkt = [];
      for (const [c, r] of [[ca, A.r + gr], [cb, B.r + gr]]) for (let i = 0; i < 48; i++) { const f = i / 48 * Math.PI * 2; const q = c.clone().addScaledVector(u, Math.cos(f) * r).addScaledVector(v, Math.sin(f) * r); pkt.push({ q, x: q.clone().sub(ca).dot(u), y: q.clone().sub(ca).dot(v) }); }
      pkt.sort((s, t) => s.x - t.x || s.y - t.y); const kr = (o, s, t) => (s.x - o.x) * (t.y - o.y) - (s.y - o.y) * (t.x - o.x), dolne = [], gorne = [];
      for (const q of pkt) { while (dolne.length >= 2 && kr(dolne[dolne.length - 2], dolne[dolne.length - 1], q) <= 0) dolne.pop(); dolne.push(q); }
      for (const q of pkt.slice().reverse()) { while (gorne.length >= 2 && kr(gorne[gorne.length - 2], gorne[gorne.length - 1], q) <= 0) gorne.pop(); gorne.push(q); }
      const obrys = [...dolne.slice(0, -1), ...gorne.slice(0, -1)].map(o => o.q);
      const krzywa = new THREE.CatmullRomCurve3(obrys, true), kolor = p.rodzaj === 'lancuch' ? C['lacznik-ciemny'] : '#151517';
      this.pasyG.add(new THREE.Mesh(new THREE.TubeGeometry(krzywa, Math.max(60, obrys.length * 2), gr, 8, true), mat(kolor)));
    }
  }
  // Podgląd części przed przypięciem: elementy ids z modelu m (kopii z dołożoną częścią) jako półprzezroczysta sylwetka.
  pokazDuch(m, ids) {
    this.duch.clear();
    if (m && ids) { const u = m.uklad(); for (const id of ids) { const el = m.el(id); if (!el || !u.get(id)) continue; const g = new THREE.Group();
      for (const x of this.ksztalt(m, el)) { if (x.rola === 'otwor') continue; g.add(new THREE.Mesh(x.geo, this.material('duch', 'zwykly'))); if (x.lin) g.add(new THREE.LineSegments(x.lin, this.material('krawedz', 'zaznaczony'))); }
      g.matrixAutoUpdate = false; g.matrix.fromArray(u.get(id).m); this.duch.add(g); } }
    this.redraw();
  }
  podswietl(i) {
    if (i === this.najechane) return;
    this.najechane = i; if (this.onNajedz) this.onNajedz(i);
    for (const k of this.znaczniki.children) k.scale.setScalar((k.userData.skala || 1) * (k.userData.miejsce === i ? 1.7 : 1));
    this.canvas.style.cursor = i >= 0 ? 'pointer' : '';
    this.redraw();
  }

  /* ---------- rysowanie i kamera (z Majstra) ---------- */
  resize() {
    const w = this.canvas.parentElement.clientWidth, h = this.canvas.parentElement.clientHeight;
    if (!w || !h) return;
    this.w = w; this.h = h;
    this.ostrosc();
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (!this.moved) this.fit(!this.fittedView);
    this.fittedView = true;
    this.draw();
  }
  // duży monitor (4K): najwyżej ok. 3,7 mln pikseli obrazu, czyli tyle co 2560 × 1440 — dalej rysowanie się zacina
  // (zgłoszenie Michała 3.12.2026); w ruchu na wolnym komputerze dodatkowo mniej (this._jak, zob. ruch)
  ostrosc() {
    const w = this.w, h = this.h; if (!w || !h) return;
    const pelna = Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / (w * h))));
    this.renderer.setPixelRatio(Math.max(0.75, pelna * (this._jak || 1))); this.renderer.setSize(w, h, false);
  }
  // Wydajność (4.12.2026): w ruchu (jazda, kręcenie silnikiem) program mierzy czas klatki. Gdy klatki są wolne (mniej niż
  // ok. 45 na sekundę), rysuje obraz w mniejszej rozdzielczości, krok po kroku (najmniej połowa pełnej i nie mniej niż
  // 0,75 piksela na piksel), dopóki to pomaga; jeśli mniejszy obraz nic
  // nie przyspieszył (wolna jest fizyka, nie karta graficzna), wraca do poprzedniej ostrości. Po zatrzymaniu obraz
  // wraca do pełnej ostrości.
  ruch(v) {
    if (!!v === !!this._ruch) return;
    this._ruch = v ? { d: [], p: 0 } : null;
    if (!v && (this._jak || 1) !== 1) { this._jak = 1; this.ostrosc(); this.redraw(); }
  }
  mierz() {
    const r = this._ruch, t = performance.now(); if (r.p) r.d.push(t - r.p); r.p = t; if (r.d.length < 20) return;
    const med = r.d.sort((a, b) => a - b)[10]; r.d = [];
    if (r.przed) { const pomoglo = med < r.przed * 0.9; if (!pomoglo) { this._jak = r.jakPrzed; r.stop = true; this.ostrosc(); } r.przed = 0; if (!pomoglo) return; }
    if (!r.stop && med > 22 && (this._jak || 1) > 0.5) { r.przed = med; r.jakPrzed = this._jak || 1; this._jak = Math.max(0.5, r.jakPrzed * 0.75); this.ostrosc(); }
  }
  // tor, który jeszcze rośnie, dokańcza wzrost także wtedy, gdy jazda stoi (recenzja 4.12.2026: dziury po Stop)
  draw() { this.frames++; if (this._ruch) this.mierz(); if (this._torRosnie && this.animujTor()) this.redraw(); this.renderer.render(this.scene, this.cam); }
  redraw() { if (this.pending) return; this.pending = true; requestAnimationFrame(() => { this.pending = false; this.draw(); }); }
  bounds() {
    if (this.tryb === 'druk') return this._boxDruk;
    if (this._box) return this._box;
    this.content.updateMatrixWorld(true);
    const b = new THREE.Box3(); for (const g of this.siatki) b.expandByObject(g);
    this._box = b.isEmpty() ? new THREE.Box3(new THREE.Vector3(-80, -60, 0), new THREE.Vector3(80, 60, 40)) : b;
    return this._box;
  }
  axes() {
    this.cam.updateMatrixWorld();
    const m = this.cam.matrixWorld;
    return { r: new THREE.Vector3().setFromMatrixColumn(m, 0), u: new THREE.Vector3().setFromMatrixColumn(m, 1), f: this.cam.getWorldDirection(new THREE.Vector3()) };
  }
  look(f) { this.cam.lookAt(this.cam.position.clone().add(f)); this.cam.updateMatrixWorld(); }
  // Pokaż wszystko: kierunek patrzenia zostaje, chyba że iso = true (z ukosa); wokół modelu zostaje miejsce na panele
  fit(iso) {
    const b = this.bounds(), c = b.getCenter(new THREE.Vector3());
    if (![...this.cam.position.toArray(), ...this.cam.quaternion.toArray()].every(Number.isFinite)) { this.cam.position.set(0, 0, 0); this.cam.quaternion.identity(); iso = true; }   // kamera, która się zgubiła, wraca
    if (iso) this.look(new THREE.Vector3(-1, 1.25, -0.9).normalize());
    const { r, u, f } = this.axes(), t = Math.tan(FOV * Math.PI / 360);
    let d = 1;
    for (let i = 0; i < 8; i++) {
      const q = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c);
      d = Math.max(d, Math.abs(q.dot(u)) / t - q.dot(f), Math.abs(q.dot(r)) / (t * this.cam.aspect) - q.dot(f));
    }
    this.cam.position.copy(c).addScaledVector(f, -d * (this.tryb === 'druk' ? 1.45 : 1.3));   // maszyna duża na ekranie (zgłoszenie 3.12.2026)
    this.cam.updateMatrixWorld();
    this.moved = false; this.zoomAim = null; this.redraw();
  }
  orbit(dx, dy) {
    const pivot = this.bounds().getCenter(new THREE.Vector3()), { r, f } = this.axes();
    const now = Math.asin(Math.max(-1, Math.min(1, f.z)));
    const pitch = Math.max(-LIM, Math.min(LIM, now - dy * ROT)) - now;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -dx * ROT).multiply(new THREE.Quaternion().setFromAxisAngle(r, pitch));
    this.cam.position.sub(pivot).applyQuaternion(q).add(pivot);
    this.look(f.applyQuaternion(q));
    this.moved = true; this.zoomAim = null; this.redraw();
  }
  pan(dx, dy, p = this.pointAt(this.w / 2, this.h / 2)) {
    const { r, u, f } = this.axes(), d = Math.max(1, p.clone().sub(this.cam.position).dot(f));
    const s = 2 * d * Math.tan(FOV * Math.PI / 360) / this.h;
    this.cam.position.addScaledVector(r, -dx * s).addScaledVector(u, dy * s);
    this.cam.updateMatrixWorld();
    this.moved = true; this.zoomAim = null; this.redraw();
  }
  promien(x, y) { this.cam.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.cam); }
  pointAt(x, y) {
    this.promien(x, y);
    const hit = this.ray.intersectObjects(this.tryb === 'druk' ? this.plytaG.children : this.siatki, true)[0];
    if (hit) return hit.point;
    const p = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
    if (p && p.distanceTo(this.cam.position) < 4000) return p;
    const f = this.cam.getWorldDirection(new THREE.Vector3()), d = Math.max(NEAREST, this.bounds().getCenter(new THREE.Vector3()).sub(this.cam.position).dot(f));
    return this.ray.ray.at(d / this.ray.ray.direction.dot(f), new THREE.Vector3());
  }
  zoom(x, y, k) {
    const now = performance.now(), a = this.zoomAim;
    if (!a || now - a.t > 250 || a.x !== x || a.y !== y) this.zoomAim = { x, y, p: this.pointAt(x, y) };
    this.zoomAim.t = now;
    const to = this.zoomAim.p.clone().sub(this.cam.position), d = to.length(), left = Math.min(4000, d / k);
    if (k > 1 && left < NEAREST) { if (d <= NEAREST) return; this.cam.position.addScaledVector(to, 1 - NEAREST / d); }
    else this.cam.position.addScaledVector(to, 1 - left / d);
    this.cam.updateMatrixWorld();
    this.moved = true; this.redraw();
  }
  // co jest pod kursorem: { miejsce } (kropka), { el } albo null
  trafienie(x, y) {
    if (this.tryb === 'druk') return null;
    this.promien(x, y);
    const k = this.ray.intersectObjects(this.znaczniki.children, false)[0], h = this.ray.intersectObjects(this.siatki, true).find(x => x.object.isMesh);
    // kropka liczy się tylko wtedy, gdy nie zasłania jej żadna bryła (kropka wystaje 1,6 mm nad powierzchnię)
    if (k && (!h || k.distance <= h.distance + 2)) return { miejsce: k.object.userData.miejsce };
    return h ? { el: h.object.userData.el } : null;
  }

  /* ---------- mysz i gładzik (z Majstra) ---------- */
  wheel(e, x, y, now) {
    const line = e.deltaMode === 1 ? 33 : 1;
    if (e.ctrlKey) { this.zoom(x, y, Math.exp(-Math.max(-40, Math.min(40, e.deltaY * line)) * PINCH)); return; }
    const looks = e.deltaMode !== 0 || (e.deltaX === 0 && !!e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0);
    const last = this.wheelLast, mouse = looks && !(e.deltaMode === 0 && last && !last.mouse && now - last.t < 250);
    this.wheelLast = { mouse, t: now };
    if (mouse) this.zoom(x, y, Math.exp(-(e.deltaY || e.deltaX) * line * WHEEL));
    else if (e.shiftKey) this.pan(-e.deltaX, -e.deltaY);
    else this.orbit(-e.deltaX * PAD_ROT, -e.deltaY * PAD_ROT);
  }
  bindInput() {
    const el = this.canvas;
    const at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    el.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = at(e); this.wheel(e, x, y, performance.now()); }, { passive: false });
    let drag = null;
    el.addEventListener('pointerdown', e => {
      if (drag || e.button > 2) return;
      e.preventDefault();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, pan: e.button === 2, lewy: e.button === 0, ruch: false, p: this.pointAt(...at(e)) };
      // tryb „Pokręć”: chwycony wirnik obraca się za kursorem zamiast obracać widok
      if (this.onChwyt && e.button === 0) {
        const t = this.trafienie(...at(e)), ch = t && t.el !== undefined ? this.onChwyt(t.el) : null;
        if (ch) {
          const c = new THREE.Vector3(...ch.p).applyMatrix4(this.content.matrixWorld), n = new THREE.Vector3(...ch.n), doKam = this.cam.position.clone().sub(c).normalize(), s = c.clone().project(this.cam);
          drag.krec = { cx: (s.x + 1) / 2 * this.w, cy: (1 - s.y) / 2 * this.h, znak: n.dot(doKam) >= 0 ? 1 : -1, przodem: Math.abs(n.dot(doKam)) };
          el.style.cursor = 'grabbing';
        }
      }
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (!drag) {
        const t = this.trafienie(...at(e)); this.podswietl(t && t.miejsce !== undefined ? t.miejsce : -1);
        if (!(t && t.miejsce !== undefined)) el.style.cursor = this.onNajazd ? (this.onNajazd(t && t.el !== undefined ? t.el : null) ? 'grab' : '') : t ? 'pointer' : '';
        return;
      }
      if (e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (!drag.ruch && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return;
      if (!drag.ruch) { drag.ruch = true; this.podswietl(-1); }
      if (drag.krec) {
        const k = drag.krec, [x, y] = at(e), r = Math.hypot(x - k.cx, y - k.cy);
        let d;   // kąt wokół osi widzianej na ekranie; gdy oś leży bokiem albo kursor jest przy samej osi — ruch w poziomie
        if (k.przodem > 0.3 && r > 14) { const a1 = Math.atan2(y - k.cy, x - k.cx), a0 = Math.atan2(y - dy - k.cy, x - dx - k.cx); let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; d = -da * 180 / Math.PI * k.znak; }
        else d = dx * 0.8;
        if (this.onKrec) this.onKrec(d);
        return;
      }
      if (drag.pan || e.shiftKey) this.pan(dx, dy, drag.p); else this.orbit(dx, dy);
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const klik = drag.lewy && !drag.ruch && e.type === 'pointerup', krecil = !!drag.krec; drag = null;
      if (krecil) { el.style.cursor = ''; if (this.onPusc) this.onPusc(); if (!klik) return; }
      if (klik && this.onPick) this.onPick(this.trafienie(...at(e)));
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
    el.addEventListener('pointerleave', () => { if (!drag) this.podswietl(-1); });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
}

// profil (punkty w płaszczyźnie prostopadłej do osi) wyciągnięty wzdłuż osi, na środku
function profil(punkty, grubosc, os) {
  const s = new THREE.Shape(punkty.map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(s, { depth: grubosc, bevelEnabled: false });
  g.translate(0, 0, -grubosc / 2);
  if (os === 'y') g.rotateX(Math.PI / 2);          // (a, b) → (x, z), grubość wzdłuż y
  else if (os === 'x') { g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); }
  return g;
}
// ciemne znaki otworów na powierzchni (otwory naprawdę wycina dopiero bryła do druku)
function otwory(zaczepy) {
  const v = [], N = 18, wekt = n => { const a = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], u = norm(krz(n, a)); return [u, krz(n, u)]; };
  const dodaj = (p, n, typ) => {
    const [u, w] = wekt(n), q = (a, b) => [p[0] + u[0] * a + w[0] * b, p[1] + u[1] * a + w[1] * b, p[2] + u[2] * a + w[2] * b];
    if (typ === 'krzyzowy') {
      for (const [a, b, c, d] of [[-6, -2.25, 6, 2.25], [-2.25, -6, 2.25, 6]]) v.push(...q(a, b), ...q(c, b), ...q(c, d), ...q(a, b), ...q(c, d), ...q(a, d));
    } else for (let i = 0; i < N; i++) { const a0 = 2 * Math.PI * i / N, a1 = 2 * Math.PI * (i + 1) / N; v.push(...p, ...q(6 * Math.cos(a0), 6 * Math.sin(a0)), ...q(6 * Math.cos(a1), 6 * Math.sin(a1))); }
  };
  for (const z of zaczepy) {
    if (z.typ !== 'okragly' && z.typ !== 'krzyzowy') continue;
    const sh = (s, d) => z.p.map((x, i) => x + s * z.n[i] * d);
    if (z.przelotowy) { dodaj(sh(1, z.dlugosc / 2 + 0.05), z.n, z.typ); dodaj(sh(-1, z.dlugosc / 2 + 0.05), z.n.map(x => -x), z.typ); }
    else dodaj(sh(-1, 0.95), z.n, z.typ);
  }
  if (!v.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return g;
}
const krz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a); return a.map(x => x / l); };

// Miniatura jednej części (np. zamówionej u Claude'a): osobna mała scena na podanym płótnie, część obraca się powoli
// (bez ruchu, gdy system prosi o ograniczenie animacji). siatka = { v, t } z wątku brył. Oddaje funkcję, która ją wyłącza.
export function miniatura(canvas, siatka, motyw = 'dark') {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const w = canvas.clientWidth || 220, h = canvas.clientHeight || 160; r.setSize(w, h, false);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, w / h, 1, 5000); cam.up.set(0, 0, 1);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x9a9aa2, 1.9)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(0.45, -0.6, 0.85); sc.add(sun);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(siatka.v, 3)); g.setIndex(new THREE.BufferAttribute(siatka.t, 1)); g.computeVertexNormals();
  const C = COL[motyw] || COL.dark, mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: C.korpus, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: C.krawedz, transparent: true, opacity: 0.5 })));
  g.computeBoundingSphere(); const s = g.boundingSphere; mesh.position.set(-s.center.x, -s.center.y, -s.center.z);
  const obrot = new THREE.Group(); obrot.add(mesh); sc.add(obrot);
  const d = s.radius / Math.sin(15 * Math.PI / 180) * 1.05; cam.position.set(-d * 0.55, -d * 0.65, d * 0.52); cam.lookAt(0, 0, 0);
  const stoj = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, t0 = performance.now(); const klatka = t => { obrot.rotation.z = stoj ? 0.5 : (t - t0) / 4000; r.render(sc, cam); if (!stoj) raf = requestAnimationFrame(klatka); };
  raf = requestAnimationFrame(klatka);
  return () => { cancelAnimationFrame(raf); g.dispose(); r.dispose(); };
}

// Miniatura jako obrazek (do list: szuflada „Moje części”, części od Claude'a). Jedno wspólne płótno i jedna scena;
// wynik — adres obrazka PNG. siatka = { v, t } z wątku brył.
let wspolne = null;
export function miniaturaObraz(siatka, motyw = 'dark', w = 112, h = 88) {
  if (!wspolne) { const cv = document.createElement('canvas'); const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); wspolne = { cv, r }; }
  const { cv, r } = wspolne; r.setPixelRatio(2); r.setSize(w, h, false);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, w / h, 1, 5000); cam.up.set(0, 0, 1);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x9a9aa2, 1.9)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(0.45, -0.6, 0.85); sc.add(sun);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(siatka.v, 3)); g.setIndex(new THREE.BufferAttribute(siatka.t, 1)); g.computeVertexNormals();
  const C = COL[motyw] || COL.dark, mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: C.korpus, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  const kr = new THREE.EdgesGeometry(g, 25); mesh.add(new THREE.LineSegments(kr, new THREE.LineBasicMaterial({ color: C.krawedz, transparent: true, opacity: 0.5 })));
  g.computeBoundingSphere(); const s = g.boundingSphere; mesh.position.set(-s.center.x, -s.center.y, -s.center.z); sc.add(mesh);
  const d = s.radius / Math.sin(15 * Math.PI / 180) * 1.02; cam.position.set(-d * 0.55, -d * 0.65, d * 0.52); cam.lookAt(0, 0, 0);
  r.setClearColor(0x000000, 0); r.render(sc, cam); const url = cv.toDataURL('image/png'); g.dispose(); kr.dispose(); return url;
}

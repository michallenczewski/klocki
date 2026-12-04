// Monster truck z klocków Technic na baterię (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj,
// zasilanie, ikona i buduj (zob. spis.js).
//
// Podwozie: dwie ściany z belek 15, dziesięć modułów od siebie (A w y = 0, B w y = 10), spięte belkami poprzecznymi. Osie
// kół wiszą moduł pod ścianami w nogach belek T (przód w otworze 0, tył w 14), więc podwozie stoi wysoko nad ziemią.
// Na wysokości osi kół biegnie wał wzdłuż środka auta (y = 5), w dwóch belkach poprzecznych (otwory 3 i 11), które wiszą na łącznikach kątowych przypiętych do ścian. Otwory ścian od przodu:
//   0 / 14 — przednia / tylna oś (belki T od środka obu ścian), zębatka stożkowa 12 moduł obok wału, na końcach ramiona kół
//   2 / 12 — łączniki kątowe niosące belki poprzeczne (3 / 11)
//   3…11   — pojemnik na baterie od środka ściany A, nisko między osiami
//   6 / 8  — od zewnątrz pionowe belki 3 z uchami amortyzatorów przednich / tylnych
// Silnik leży wzdłuż auta obok wału (y = 7), przypięty czołem do tylnej belki poprzecznej; jego oś wychodzi do tyłu.
// Napęd: silnik → zębatka za tylną belką poprzeczną → zębatka na wale → wał (dwa kawałki spięte łącznikiem) →
// zębatki stożkowe na obu końcach wału → zębatki stożkowe na przedniej i tylnej osi → łańcuchy na czterech ramionach
// → cztery wielkie koła.
// Zawieszenie (z prawdziwych części, 4.12.2026): każde koło osobno na ramieniu z belki L 3 × 5, luźno na końcu
// przedniej albo tylnej osi (za ścianą), zgięciem na osi. Długie ramię belki idzie poziomo dwa moduły na zewnątrz auta
// do krótkiej osi z kołem; napęd idzie po nim łańcuchem — zębatka na osi kół leży na osi obrotu ramienia, więc łańcuch
// zostaje napięty przy każdym wychyleniu. Krótkie ramię belki sterczy pionowo w górę ponad ścianę, a w jego górnym
// otworze jest oko tłoczyska amortyzatora 6,5, który leży poziomo nad łańcuchem, wzdłuż auta, z uchem na pionowej
// belce 3 przypiętej do ściany. Ramię i krótkie ramię belki tworzą dźwignię kątową: gdy koło idzie w górę, krótkie
// ramię wciska tłoczysko w amortyzator (koło ugina się o kilkanaście stopni w każdą stronę). Para zębatek zamiast
// łańcucha nie pasowała: przy wychyleniu zęby wchodziły w siebie (mechanika nie obraca zębatki obiegającej drugą).
// Uwaga (jazda.js): ramię siedzi na osi napędzanej, więc jazda bierze cały napęd z amortyzatorami za jeden zespół
// i zawieszenia tych kół jeszcze nie ugina (pętla z amortyzatorem jest rozpoznawana tylko na ramieniu na kołku).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Monster truck';
export const rodzaj = 'jezdzi';
export const zasilanie = 'bateria';
// monster truck z boku: dwa wielkie koła, wysoko nad nimi nadwozie z kabiną
export const ikona = [
  ['circle', { cx: 7, cy: 20, r: 6 }], ['circle', { cx: 21, cy: 20, r: 6 }],
  ['path', { d: 'M2 12h24v-3H17l-2-4H9l-1 4H2z' }], ['path', { d: 'M7 12v2M21 12v2' }],
];

const M = 20;

export const buduj = ({ m, na, naOsi, sciana, kNaOsi, celuj, wybor }) => {
  // ---- odmiany ----
  const d = wybor([92, 92, 88], 92);                                   // większe koła ocierałyby się przód o tył
  const opona = wybor(['terenowa', 'kolce', 'balonowa', 'terenowa'], 'terenowa');   // traktorowa: wysokie klocki bieżnika trzęsą zawieszeniem w jeździe (przechył do 40°)
  const felga = wybor(['szprychy', 'gwiazda', 'dziurki', 'tarcza'], 'szprychy');
  const [zS, zW] = wybor([[16, 16], [8, 24], [16, 16]], [16, 16]);    // zębatka silnika i wału (2 moduły): zwykle albo wolno i mocno
  const silnik = wybor(['sredni', 'sredni', 'l'], 'sredni');

  // ---- pomocnicy ----
  const P = (e, zid, st) => m.wSwiecie(e, m.zaczep(e, zid), st).p;
  const kolki = e => m.elementy.filter(x => x.nalezy === e.id).map(x => x.zaczepRodzica);
  const blisko = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])) < 1;
  const A = na('belka', null, null, { dl: 15 });
  const xA = i => P(A, 'otw:' + i)[0];
  let zn = 1;
  const Y = h => h * 10 * zn;                                           // Y świata w połówkach modułu (A w 0, B w 20)
  const zO = -M;                                                        // wysokość osi kół i wału
  // oś w otworze zid części r, której środek wypada w punkcie świata (jedna współrzędna: k = 0 x, 1 y; v)
  const osSrodkiem = (r, zid, dl, k, v) => {
    const o = na('os', r, zid, { dlugosc: dl });
    for (let s = 0; s <= 2 * dl; s = s > 0 ? -s : 1 - s) { m.ustawParametr(o, 'wysun', s); if (Math.abs(m.uklad().get(o.id).m[12 + k] - v) < 0.5) return o; }
    throw new Error(`oś w ${r.typ} ${zid} nie staje środkiem w ${v}`);
  };
  // miejsce na osi najbliższe punktowi świata q
  const kW = (o, q) => { const mo = m.uklad().get(o.id).m; return Math.round(((q[0] - mo[12]) * mo[4] + (q[1] - mo[13]) * mo[5] + (q[2] - mo[14]) * mo[6]) / 10); };
  const wQ = (typ, o, q, par) => naOsi(typ, o, kW(o, q), par);
  // część typ przypięta do otworu zid rodzica r, ustawiona tak, żeby ok(e) — próbuje obu stron i czterech obrotów
  const ustawiona = (typ, r, zid, par, ok, o = {}) => {
    for (const mj of m.miejsca(typ, null, par).filter(x => x.el === r && x.z.id === zid && (o.strona === undefined || !!x.strona))) {
      const e = m.dodaj(typ, mj, par); if (o.luz !== undefined) m.ustawLuz(e, o.luz);
      for (let i = 0; i < 4; i++) { if (ok(e)) return e; m.obroc(e); if (o.luz !== undefined) m.ustawLuz(e, o.luz); }
      m.usun(e.id);
    }
    throw new Error(`${typ} nie staje przy ${r.typ} ${zid}`);
  };
  // zębatka stożkowa w punkcie q na osi o, zębami w stronę punktu x (przecięcia osi)
  const stozek = (o, q, x) => {
    const e = wQ('zebatka-stozkowa', o, q, { zeby: 12 }), mo = m.uklad().get(e.id).m;
    if ((x[0] - mo[12]) * mo[4] + (x[1] - mo[13]) * mo[5] + (x[2] - mo[14]) * mo[6] < 0) { e.lustro = !e.lustro; m.zmiana(); }
    return e;
  };

  // Amortyzator jak w amortyzuj (renderer/maszyny/amortyzator.js, przekładka 0), ale najpierw obrócony okiem w stronę
  // ramienia. amortyzuj stawia go wzdłuż belki, na której siedzi — tu belka stoi pionowo, a amortyzator ma leżeć
  // poziomo; domykając pętlę z tak dalekiego ustawienia, program obracał ramię zamiast amortyzatora.
  const amortyzujPoziomo = (ramie, otwRam, rama, otwRamy) => {
    const cel = P(ramie, otwRam);
    for (const mj of m.miejsca('amortyzator', null, { rozmiar: 'r65' }).filter(x => x.el === rama && x.z.id === otwRamy && x.strona)) {
      const am = m.dodaj('amortyzator', mj, { rozmiar: 'r65' }); m.ustawLuz(am, true);
      const tl = m.dodaj('tloczysko', m.miejsca('tloczysko').find(x => x.el === am));
      celuj(am, 'tor', [cel[0], cel[2]]);
      const kat0 = ramie.kat;
      for (const A of m.otworyDoSpiecia(tl)) for (const B of m.otworyDoSpiecia(ramie).filter(x => x.z.id === otwRam)) {
        const sp = m.spnij(A, B); if (!sp) continue;
        const mech = new Mechanika(m); mech.przelicz();
        const w = mech.wirnik(tl.id), wr = mech.wirnik(ramie.id), s0 = tl.suw || 0;
        let ok = !mech.konflikty.length && w && Math.abs(s0) <= w.z.skok / 2 - 1 && ![am, tl].some(e => m.uwagi().has(e.id)) && Math.abs(ramie.kat - kat0) < 3;
        if (ok) { const ruch = [3, -6].map(d => mech.krec(wr, d) && Math.abs((tl.suw || 0) - s0) > 0.5); mech.krec(wr, 3); ok = ruch[0] && ruch[1]; }
        if (ok) return { amortyzator: am, tloczysko: tl };
        m.rozepnij(sp.id); ramie.kat = kat0; m.zmiana(); celuj(am, 'tor', [cel[0], cel[2]]);
      }
      m.usun(tl.id); m.usun(am.id);
    }
    throw new Error('amortyzator monster trucka nie staje');
  };

  // ---- podwozie ----
  // ustalamy, w którą stronę świata stoi ściana B (próbna oś w otworze 4)
  const S0 = na('os', A, 'otw:4', { dlugosc: 12 });
  m.ustawParametr(S0, 'wysun', 4); zn = Math.sign(m.uklad().get(S0.id).m[13]) || 1; m.usun(S0.id);
  // Belki poprzeczne wiszą na łącznikach kątowych: łącznik od środka ściany, jego drugi otwór (wzdłuż x) moduł pod
  // ścianą. Przednia belka niesie też ścianę B: na jej końcu drugi łącznik kątowy, a w nim ściana B (otworem 2).
  const dolny = e => Math.abs(m.wSwiecie(e, m.zaczep(e, 'bok')).n[0]) > 0.99;
  const katowy = (s, i, h) => ustawiona('lacznik-katowy', s, 'otw:' + i, undefined, e => dolny(e) && blisko(P(e, 'bok'), [xA(i), Y(h), zO]), { strona: true, luz: false });
  const belkaPop = (kat, iB, cel) => ustawiona('belka', kat, 'bok', { dl: 9 }, e => blisko(P(e, 'otw:8'), cel) && Math.abs(P(e, 'otw:0')[0] - xA(iB)) < 1, { strona: true, luz: false });
  const pF = belkaPop(katowy(A, 2, 2), 3, [xA(3), Y(18), zO]);
  const katB = ustawiona('lacznik-katowy', pF, 'otw:8', undefined, e => blisko(P(e, 'bok'), [xA(2), Y(18), 0]) && Math.abs(m.wSwiecie(e, m.zaczep(e, 'bok')).n[1]) > 0.99, { strona: true, luz: false });
  const B = ustawiona('belka', katB, 'bok', { dl: 15 }, e => { e.zaczep = 'otw:2'; m.zmiana(); m.kolki(e); return blisko(P(e, 'otw:2'), [xA(2), Y(20), 0]) && blisko(P(e, 'otw:0'), [xA(0), Y(20), 0]); }, { strona: true, luz: false });
  const sciany = [[A, 2], [B, 18]];                                     // ściana i Y (połówki) jej wnętrza
  const pT = belkaPop(katowy(A, 12, 2), 11, P(katowy(B, 12, 18), 'bok').map((v, i) => (i === 0 ? xA(11) : v)));

  // osie kół: w nogach belek T od środka obu ścian, moduł pod ścianą
  const kolo = { srednica: d, szer: 2, opona, felga };
  // Zawieszenie: za ścianą na każdym końcu osi belka L 3 × 5 (luźno na osi, zgięciem na osi). Długie ramię idzie
  // poziomo na zewnątrz auta: koło siedzi na krótkiej osi dwa moduły od osi obrotu, a napęd idzie po nim łańcuchem na
  // dwóch zębatkach 8 (jak w wahaczu motocykla) — zębatka na osi kół leży dokładnie na osi obrotu ramienia, więc ramię
  // może się wychylać, a łańcuch zostaje napięty. Krótkie ramię stoi pionowo: w jego górnym otworze oko tłoczyska
  // amortyzatora (amortyzatory niżej, po pojemniku).
  const dirX = Math.sign(xA(14) - xA(0)) || 1, ramiona = [];
  const wahacze = (o, i, sx) => {
    for (const [hW, hZ, hK] of [[-2, -4, -9], [22, 24, 29]]) {   // ramię, zębatki, koło (Y w połówkach modułu)
      const z1 = wQ('zebatka', o, [xA(i), Y(hZ), zO], { zeby: 8 });
      const par = { rozmiar: 'r3x5' }, wh = wQ('belka-l', o, [xA(i), Y(hW), zO], par);
      // belka L zgięciem na osi: długie ramię poziomo na zewnątrz (koło w otworze 2), krótkie pionowo w górę
      let uk = null;
      for (const lu of [false, true]) if (!uk) {
        wh.zaczep = 'dlugie:0'; wh.lustro = lu; m.zmiana();
        if (celuj(wh, 'dlugie:2', [xA(i) + sx * 2 * M, zO]) < 1 && P(wh, 'krotkie:2')[2] > 10) uk = ['dlugie:2', 'krotkie:2'];
      }
      if (!uk || !blisko(P(wh, uk[0]), [xA(i) + sx * 2 * M, Y(hW), zO])) throw new Error('ramię koła nie staje poziomo');
      ramiona.push({ wh, gora: uk[1], i, h: hW });
      // krótka oś w końcu ramienia: od ramienia przez zębatkę do koła
      const k = na('os', wh, uk[0], { dlugosc: 5 });
      let ok = false; for (let s = -10; s <= 10 && !ok; s++) { m.ustawParametr(k, 'wysun', s); ok = Math.abs(m.uklad().get(k.id).m[13] - Y(hW + (hZ - hW) * 2)) < 0.5; }
      if (!ok) throw new Error('krótka oś w ramieniu nie staje');
      const z2 = wQ('zebatka', k, [xA(i) + sx * 2 * M, Y(hZ), zO], { zeby: 8 });
      if (!m.dodajPas('lancuch', z1, z2)) throw new Error('łańcuch na ramieniu nie pasuje');
      wQ('kolo', k, [xA(i) + sx * 2 * M, Y(hK), zO], kolo);
    }
  };
  const osKol = (i, sx) => {
    for (const [s, h] of sciany) ustawiona('belka-t', s, 'otw:' + i, undefined, e => kolki(e).length === 2 && blisko(P(e, 'noga:1'), [xA(i), Y(h), zO]), { strona: true });
    const bt = m.elementy.filter(e => e.typ === 'belka-t' && blisko(P(e, 'noga:1'), [xA(i), Y(2), zO]))[0];
    const o = osSrodkiem(bt, 'noga:1', 15, 1, Y(10));
    wahacze(o, i, sx);
    return o;
  };
  const przod = osKol(0, -dirX), tyl = osKol(14, dirX);

  // pojemnik na baterie: od środka ściany A, środkiem w otworze 7, nisko (spód przy spodzie ścian)
  const batOk = e => { const b = m.pudlo(e); return kolki(e).length === 2 && b.max[2] > 60 && Math.abs((b.min[0] + b.max[0]) / 2 - xA(7)) < 1 && Math.sign((b.min[1] + b.max[1]) / 2) === zn; };
  let bat = null;
  for (const i of [6, 8, 10]) { try { bat = ustawiona('bateria-aaa', A, 'otw:' + i, undefined, batOk); break; } catch (e) { /* następny otwór */ } }
  if (!bat) throw new Error('pojemnik nie staje między osiami');

  // ---- amortyzatory ----
  // Każde ramię trzyma amortyzator 6,5 leżący poziomo od zewnątrz, nad łańcuchem: oko tłoczyska w górnym otworze
  // krótkiego ramienia belki L (dwa moduły nad osią koła), ucho w pionowej belce 3 przypiętej od zewnątrz do ściany
  // (na sztywno, jednym kołkiem — ściana z jednej belki nie ma nad sobą drugiego otworu; ucho moduł nad ścianą). Przednie belki stoją w otworze 6, tylne w otworze 8 —
  // amortyzatory mają po 6 modułów i nie zachodzą na siebie. Ramię z kołem i krótkie ramię belki L tworzą dźwignię
  // kątową: koło idzie w górę, krótkie ramię pcha tłoczysko w amortyzator.
  for (const r of ramiona) {
    const s = r.h < 10 ? A : B, otw = r.i === 0 ? 6 : 8;
    const pion = ustawiona('belka', s, 'otw:' + otw, { dl: 3 }, e => { e.zaczep = 'otw:0'; m.zmiana(); return blisko(P(e, 'otw:2'), [xA(otw), Y(r.h), 2 * M]); }, { strona: true, luz: false });
    amortyzujPoziomo(r.wh, r.gora, pion, 'otw:1');
  }

  // ---- wał ----
  // dwa kawałki (6 i 7 modułów) spięte łącznikiem pod pojemnikiem; zębatki stożkowe moduł od osi kół
  const x = i => xA(i);
  const wal1 = osSrodkiem(pF, 'otw:4', 6, 0, (x(0) + x(1)) / 2 + 3 * M);
  const lacz = wQ('lacznik-osi', wal1, [x(6), Y(10), zO]);
  if (Math.abs(P(lacz, 'gniazdo')[0] - x(7)) > 12) { m.usun(lacz.id); throw new Error('łącznik wału nie staje'); }
  const wal2 = (() => {
    const o = na('os', lacz, 'gniazdo', { dlugosc: 7 });
    for (let s = -7; s <= 7; s++) { m.ustawParametr(o, 'wysun', s); if (Math.abs(m.uklad().get(o.id).m[12] - x(10)) < 1) return o; }
    throw new Error('drugi kawałek wału nie staje');
  })();
  stozek(wal1, [x(1), Y(10), zO], [x(0), Y(10), zO]);
  stozek(przod, [x(0), Y(12), zO], [x(0), Y(10), zO]);
  stozek(wal2, [x(13), Y(10), zO], [x(14), Y(10), zO]);
  stozek(tyl, [x(14), Y(8), zO], [x(14), Y(10), zO]);
  wQ('zebatka', wal2, [x(12), Y(10), zO], { zeby: zW });

  // ---- silnik ----
  // czołem do tylnej belki poprzecznej od przodu, wyjściem w jej otworze 6 (y = 7); oś do tyłu, do zębatki za belką
  const sil = (() => {
    for (const mj of m.miejsca('silnik', null, { rozmiar: silnik }).filter(q => q.el === pT && q.strona)) {
      const e = m.dodaj('silnik', mj, { rozmiar: silnik, moc: 30 });
      for (const zid of m.zaczepy(e).filter(z => z.grupa === 'czolo').map(z => z.id)) for (let o = 0; o < 4; o++) {
        e.zaczep = zid; e.obrot = o; delete e.luz; m.zmiana(); m.kolki(e);
        const wy = P(e, 'wyjscie'), b = m.pudlo(e);
        if (kolki(e).length === 2 && blisko(wy, [x(11) - M, Y(14), zO]) && b.max[0] < x(11)) return e;
      }
      m.usun(e.id);
    }
    throw new Error('silnik nie staje czołem do belki poprzecznej');
  })();
  let osS = null;
  for (const dl of [2, 3]) {
    const o = na('os', sil, 'wyjscie', { dlugosc: dl });
    for (let s = -3; s <= 3 && !osS; s++) { m.ustawParametr(o, 'wysun', s); try { wQ('zebatka', o, [x(12), Y(14), zO], { zeby: zS }); } catch (e) { continue; } if (m.uwagi().size === 0) osS = o; else m.usun(m.dzieci(o.id).find(q => q.typ === 'zebatka').id); }
    if (osS) break; m.usun(o.id);
  }
  if (!osS) throw new Error('oś silnika nie sięga za belkę poprzeczną');
  new Mechanika(m).przelicz();
};

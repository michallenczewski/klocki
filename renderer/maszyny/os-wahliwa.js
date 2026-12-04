// Wahliwa oś z dwoma amortyzatorami LEGO (zawieszenie, 4.12.2026) dla maszyn z podwoziem z dwóch ścian (ciągnik,
// kombajn). Nie jest maszyną: spis.js tego pliku nie wczytuje, korzystają z niego pliki maszyn.
//
// Jak w prawdziwym modelu Technic: oś kół (zwykła belka 9) kołysze się na jednym kołku leżącym wzdłuż maszyny, więc przy
// przeszkodzie po jednej stronie jedno koło idzie w górę, drugie w dół, a podwozie zostaje prawie poziomo. Dwa
// amortyzatory 6,5 (731c01) od ramy do belki trzymają ją poziomo i pozwalają wychylić się tylko o tyle, ile mają skoku
// (ok. ±14°). Stoją prawie pionowo, zbiegając się ku górze jak litera Λ. Budowa (przed albo za końcem ścian, żeby koła
// przy kołysaniu nie zahaczały o ściany; warstwy liczone od osi ramy na zewnątrz):
//   1. dwa łączniki kątowe na poprzecznej osi ramy (os), moduł od środka, na sztywno, drugim otworem w dół — ten otwór
//      leży wzdłuż maszyny; do nich belka 3 w poprzek (wspornik);
//   2. belka 9 w poprzek, przypięta środkiem jednym kołkiem (luźno) do środkowego otworu wspornika — to jest wahliwa oś;
//   3. dwa łączniki kątowe na tej samej osi ramy, dwa moduły od środka, drugim otworem do góry; do nich belka 5 w poprzek
//      (poprzeczka, dwa moduły nad osią ramy);
//   4. na poprzeczce, moduł od środka, dwa słupki (belki 5, na sztywno, pionowo w górę, w warstwie wahliwej osi — nad
//      nią, z zapasem na kołysanie). Słupek przypięty jest otworem 4, więc jego otwór 0 jest na górze, sześć modułów nad
//      osią kołysania: amortyzator dodany do niego stoi wtedy od razu w dół, blisko swojego położenia (amortyzuj dodaje
//      go z kątem 0, a pętla domyka się tylko z bliskiego ustawienia);
//   5. amortyzatory: każdy obraca się na kołku w górnym otworze słupka (od zewnątrz), oko tłoczyska spięte kołkiem
//      z otworem wahliwej osi dwa moduły od środka (też od zewnątrz);
//   6. na końcach wahliwej osi łączniki kątowe na sztywno, drugim otworem w dół; w nich krótkie osie z kołami.
// Wszystko liczone w świecie: x — wzdłuż maszyny, y — w poprzek, z — w górę.
//   os — poprzeczna oś ramy (siedzi w ścianach); yS — środek maszyny w poprzek; zn — znak x „na zewnątrz” (−1: przed
//   ramą, 1: za nią); kola: [[y, parametry koła], …] — gdzie mają stać koła.
// Oddaje { belka, osie, amortyzatory } — osie kół (koło na każdej) — albo rzuca błąd.
import { amortyzuj } from './amortyzator.js';

export function osWahliwa({ m, naOsi, kNaOsi, spnijStyk }, { os, yS, zn, kola, typKola = 'kolo' }) {
  const p = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p, zO = m.uklad().get(os.id).m[14];
  // łączniki kątowe na osi ramy, obrócone otworem bocznym w dół (dol = −1) albo w górę, na sztywno (stoją razem z ramą)
  const lacznik = (y, dol) => {
    const l = naOsi('lacznik-katowy', os, kNaOsi(os, y)); m.ustawLuz(l, false);
    for (const k of [0, 90, 180, 270]) { l.kat = k; m.zmiana(); if ((p(l, 'bok')[2] - zO) * dol > 19) return l; }
    throw new Error('łącznik kątowy nie staje otworem ' + (dol < 0 ? 'w dół' : 'w górę'));
  };
  // strona otworu, po której przypięta część stanie dalej na zewnątrz (w kierunku zn wzdłuż x)
  const naZewnatrz = (typ, e, zid, par) => {
    const l = m.miejsca(typ, null, par).filter(x => x.el === e && x.z.id === zid && x.strona).sort((a, b) => (m.wSwiecie(e, b.z, b.strona).p[0] - m.wSwiecie(e, a.z, a.strona).p[0]) * zn);
    if (!l.length) throw new Error(`brak wolnej strony ${zid} dla ${typ}`); return l[0];
  };
  // część przypięta do otworu zid części e, ustawiona tak, żeby jej otwór cel stanął w punkcie q
  const przypnij = (typ, e, zid, par, otwor, cel, q, luz) => {
    const t = m.dodaj(typ, naZewnatrz(typ, e, zid, par), par);
    if (otwor) { t.zaczep = otwor; m.zmiana(); m.kolki(t); }
    m.ustawLuz(t, luz);
    for (let i = 0; i < 4; i++) { const c = p(t, cel); if (Math.hypot(c[1] - q[1], c[2] - q[2]) < 1) return t; m.obroc(t); }
    throw new Error(`${typ} nie staje otworem ${cel} tam, gdzie trzeba`);
  };
  // belka od łącznika a do łącznika b (otwory 0 i dl − 1), na sztywno
  const miedzy = (a, b, dl) => { const q = p(b, 'bok'), t = przypnij('belka', a, 'bok', { dl }, 'otw:0', 'otw:' + (dl - 1), q, false); spnijStyk(t, 'otw:' + (dl - 1), b, 'bok'); return t; };
  // 1. wspornik
  const [w1, w2] = [yS - 20, yS + 20].map(y => lacznik(y, -1)), wsp = miedzy(w1, w2, 3), sr = p(wsp, 'otw:1');
  // 2. wahliwa oś: belka 9 środkiem na środkowym otworze wspornika, jednym kołkiem (luźno), poziomo
  const bel = przypnij('belka', wsp, 'otw:1', { dl: 9 }, 'otw:4', 'otw:0', [0, sr[1] - 80, sr[2]], true);
  bel.kat = 0; m.zmiana();
  if (Math.abs(p(bel, 'otw:8')[2] - sr[2]) > 1) { bel.kat = 180; m.zmiana(); }
  if (Math.abs(p(bel, 'otw:8')[2] - sr[2]) > 1) throw new Error('wahliwa oś nie leży poziomo');
  // 3. poprzeczka nad osią ramy
  const [g1, g2] = [yS - 40, yS + 40].map(y => lacznik(y, 1)), pop = miedzy(g1, g2, 5);
  // 4. słupki: belki 5 w otworach 1 i 3 poprzeczki, otworem 4 na dole, otworem 0 cztery moduły wyżej
  const slupki = ['otw:1', 'otw:3'].map(zid => { const q = p(pop, zid); return przypnij('belka', pop, zid, { dl: 5 }, 'otw:4', 'otw:0', [0, q[1], q[2] + 80], false); });
  // 5. amortyzatory: każdy obraca się na kołku w górnym otworze słupka (od zewnątrz), oko tłoczyska spięte kołkiem
  //    z otworem wahliwej osi dwa moduły od środka (też od zewnątrz)
  const strZew = (e, zid) => { const l = m.otworyDoSpiecia(e).filter(x => x.z.id === zid && x.strona).sort((a, c) => (c.p[0] - a.p[0]) * zn); return l[0] && l[0].strona; };
  const amortyzatory = slupki.map(s => {
    const ys = p(s, 'otw:0')[1], zid = Math.abs(p(bel, 'otw:2')[1] - ys) < Math.abs(p(bel, 'otw:6')[1] - ys) ? 'otw:2' : 'otw:6';
    let blad = null;
    for (const stronaTl of [-1, 1]) {
      try { return amortyzuj({ m }, { ramie: bel, otworRamienia: zid, rama: s, otworRamy: 'otw:0', strona: strZew(s, 'otw:0'), przekladka: 0, rozmiar: 'r65', stronaTl, stronaRamienia: strZew(bel, zid) }); }
      catch (e) { blad = e; }
    }
    throw blad;
  });
  // 6. łączniki na końcach wahliwej osi, otworem w dół; w nich osie kół
  const osie = [];
  for (const [y, par] of kola) {
    const koniec = Math.abs(p(bel, 'otw:0')[1] - y) < Math.abs(p(bel, 'otw:8')[1] - y) ? 'otw:0' : 'otw:8', q = p(bel, koniec);
    const l = przypnij('lacznik-katowy', bel, koniec, undefined, null, 'bok', [0, q[1], q[2] - 20], false);
    // oś od łącznika do koła: najkrótsza, na której koło staje w y, a oś nie wystaje do środka za łącznik
    const yl = p(l, 'bok')[1], wk = m.naOsi(typKola, m.poprawione(m.czesc({ typ: typKola }), par)) || 1;
    let o = null;
    for (let dlo = 2; dlo <= 12 && !o; dlo++) {
      const t = m.dodaj('os', m.miejsca('os', null, { dlugosc: dlo }).find(x => x.el === l && x.z.id === 'bok'), { dlugosc: dlo });
      for (let w = -dlo; w <= dlo; w++) {
        m.ustawParametr(t, 'wysun', w);
        const k = kNaOsi(t, y), mo = m.uklad().get(t.id).m, kon = [-dlo, dlo].map(h => mo[13] + mo[5] * h * 10);
        const wewn = Math.min(...kon.map(v => Math.abs(v - yS))), lacznikW = Math.abs(yl - yS);
        if (wewn < lacznikW - 12) continue;   // wystaje za łącznik do środka
        if (m.wolneNaOsi(t, wk).includes(k)) { o = t; break; }
      }
      if (!o) m.usun(t.id);
    }
    if (!o) throw new Error('brak osi dla koła wahliwej osi');
    naOsi(typKola, o, kNaOsi(o, y), par); osie.push(o);
  }
  return { belka: bel, osie, amortyzatory };
}


// Wahliwa oś (zawieszenie, 3.12.2026) dla maszyn z podwoziem z dwóch ścian (ciągnik, kombajn). Nie jest maszyną:
// spis.js tego pliku nie wczytuje, korzystają z niego pliki maszyn.
//
// Jak w prawdziwym ciągniku: oś kół kołysze się na jednym kołku leżącym wzdłuż maszyny, więc przy przeszkodzie po
// jednej stronie jedno koło idzie w górę, drugie w dół, a podwozie zostaje prawie poziomo. Budowa (od ramy na zewnątrz,
// przed albo za końcem ścian, żeby koła przy kołysaniu nie zahaczały o ściany):
//   1. dwa łączniki kątowe na poprzecznej osi ramy (os), po obu stronach środka, na sztywno, drugim otworem w dół —
//      ten otwór leży wzdłuż maszyny;
//   2. belka 3 w poprzek, przypięta do obu łączników (wspornik);
//   3. wahacz ze sprężyną w poprzek, przypięty jednym kołkiem do środkowego otworu wspornika — to jest wahliwa oś;
//   4. na końcach wahacza łączniki kątowe na sztywno, drugim otworem w dół; w nich krótkie osie z kołami (toczą się same).
// Wszystko liczone w świecie: x — wzdłuż maszyny, y — w poprzek, z — w górę.
//   os — poprzeczna oś ramy (siedzi w ścianach); yS — środek maszyny w poprzek; zn — znak x „na zewnątrz” (−1: przed
//   ramą, 1: za nią); dl — długość wahacza (5, 7, 9); kola: [[y, parametry koła], …] — gdzie mają stać koła.
// Oddaje { wahacz, osie } — osie kół (koło na każdej) — albo rzuca błąd.
export function osWahliwa({ m, naOsi, kNaOsi, spnijStyk }, { os, yS, zn, dl = 9, kola, typKola = 'kolo' }) {
  const p = (e, zid) => m.wSwiecie(e, m.zaczep(e, zid)).p, zO = m.uklad().get(os.id).m[14];
  // 1. łączniki kątowe na osi ramy, obrócone otworem bocznym w dół, na sztywno (stoją razem z ramą, oś się w nich kręci)
  const wspornik = [yS - 20, yS + 20].map(y => {
    const l = naOsi('lacznik-katowy', os, kNaOsi(os, y)); m.ustawLuz(l, false);
    for (const k of [0, 90, 180, 270]) { l.kat = k; m.zmiana(); if (p(l, 'bok')[2] < zO - 19) return l; }
    throw new Error('łącznik kątowy nie staje otworem w dół');
  });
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
  const [w1, w2] = wspornik, q1 = p(w1, 'bok'), q2 = p(w2, 'bok'), sr = q1.map((v, i) => (v + q2[i]) / 2);
  // 2. wspornik: belka 3 od łącznika do łącznika
  const b = przypnij('belka', w1, 'bok', { dl: 3 }, 'otw:0', 'otw:2', q2, false);
  spnijStyk(b, 'otw:2', w2, 'bok');
  // 3. wahacz środkiem na środkowym otworze wspornika, jednym kołkiem (luźno)
  const s = (dl - 1) / 2, wah = przypnij('wahacz', b, 'otw:1', { dl }, 'otw:' + s, 'otw:0', [0, sr[1] - s * 20, sr[2]], true);
  wah.kat = 0; m.zmiana();
  // 4. łączniki na końcach wahacza, otworem w dół; w nich osie kół
  const osie = [];
  for (const [y, par] of kola) {
    const koniec = Math.abs(p(wah, 'otw:0')[1] - y) < Math.abs(p(wah, 'otw:' + (dl - 1))[1] - y) ? 'otw:0' : 'otw:' + (dl - 1), q = p(wah, koniec);
    const l = przypnij('lacznik-katowy', wah, koniec, undefined, null, 'bok', [0, q[1], q[2] - 20], false);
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
  return { wahacz: wah, osie };
}

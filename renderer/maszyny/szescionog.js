// Maszyna z klocków Technic (zob. maszyny.js: pomocnicy budowy). Plik oddaje nazwa, rodzaj, ikona i buduj (zob. spis.js).
import { Mechanika } from '../mechanika.js';

export const nazwa = 'Sześcionóg';
export const rodzaj = 'chodzi';
// grzbiet z silnikiem na wieżyczce i sześć nóg z kolanami
export const ikona = [['rect', { x: 2, y: 9, width: 24, height: 5, rx: 2.5 }], ['rect', { x: 10, y: 2, width: 8, height: 5, rx: 1 }], ['path', { d: 'M14 7v2' }],
  ['path', { d: 'M5 14l-2 5 2 6M9 14l2 5-2 6M13 14l-2 5 2 6M15 14l2 5-2 6M19 14l-2 5 2 6M23 14l2 5-2 6' }]];
export const buduj = (({ m, na, naOsi, spnijStyk, sciana, strona, celuj, przeciecie, xz, wybor, naped }) => {
  // Dwie ściany z belek 15 i rząd pięciu zębatek 24 jak w czworonogu. Korby siedzą na osiach 4 i 10, wahacze obracają się
  // luźno na osiach 1, 7 i 13 — stopa chodzi pod osią swojego wahacza, więc trzy nogi z każdej strony mają osobne miejsce.
  // Czop korby przy osi 4 niesie dwie nogi (do osi 1 i do osi 7): jedna jest odbiciem drugiej, więc chodzą na zmianę.
  // Napęd: po obu stronach na ścianie stoi wieżyczka (belka T przypięta w otwory 6 i 8, na niej pionowa belka 5) — nad
  // nogami, w pasie, w którym korby i nogi nigdy nie sięgają. Przez obie wieżyczki idzie górna oś z zębatką 40, która
  // między ścianami zazębia się z zębatką 24 środkowej osi. Silnik przypięty czołem do jednej wieżyczki kręci górną osią;
  // ręcznie — korba albo pokrętło na drugim końcu tej osi.
  // Odmiany (tylko te, które chodzą): długość nogi i miejsce kolana na niej, strona silnika, korba albo pokrętło.
  // Większe pokrętło zahaczałoby o tulejkę na czopie korby.
  const [kn, kw, dlN] = wybor([[4, 4, 9], [4, 4, 11], [5, 4, 9], [4, 4, 7]], [4, 4, 9]);
  const strSil = wybor([-1, 1], -1);   // po której stronie stoi silnik (−1: ściana A)
  const reka = wybor([['korba', { rodzaj: 'raczka', dl: 2 }], ['korba', { rodzaj: 'raczka', dl: 3 }], ['korba', { rodzaj: 'raczka', dl: 4 }],
    ['pokretlo', { srednica: 3, uchwyt: 'raczka' }], ['pokretlo', { srednica: 4, uchwyt: 'karby' }]], ['korba', { rodzaj: 'raczka', dl: 2 }]);
  const A = na('belka', null, null, { dl: 15 });
  const os = (i, dl, c) => { const o = na('os', A, 'otw:' + i, { dlugosc: dl }); m.ustawParametr(o, 'wysun', -c); return o; };
  // część na osi w miejscu, które w świecie leży h połówek modułu od środka ściany A (ściana B stoi na 4)
  const wsun = (typ, o, h, par) => { const k = m.wolneNaOsi(o, 1).find(x => Math.abs(m.wSwiecie(o, m.zaczep(o, 'poz:' + x)).p[1] - h * 10) < 1); if (k === undefined) throw new Error(`brak miejsca dla ${typ} na wysokości ${h}`); return naOsi(typ, o, k, par); };
  const osie = [os(1, 5, 2), os(4, 5, 2), os(7, 11, 2), os(10, 5, 2), os(13, 5, 2)];   // osie kończą się równo z korbą albo wahaczem
  const B = sciana('belka', osie[0], 2, 'otw:1', { dl: 15 });
  for (const o of osie) wsun('zebatka', o, 2, { zeby: 24 });
  const P = (znak, n) => (znak === 1 ? 4 + 2 * n : -2 * n);   // n-ta płaszczyzna na zewnątrz ściany
  // Korby: po dwie na osiach 4 i 10. Lewa stoi naprzeciw prawej, a oś 10 jest pół obrotu za osią 4 (o całe zęby, żeby
  // zębatki dalej pasowały) — sąsiednie nogi chodzą na zmianę, trójkami.
  new Mechanika(m).przelicz();
  const korby = [-1, 1].map(znak => [1, 3].map(nr => wsun('belka-z-osia', osie[nr], P(znak, 1), { dl: 2 })));
  const kierunek = kr => { const a = xz(kr, 'otw:1'), b = xz(kr, 'piasta'); return Math.atan2(a[1] - b[1], a[0] - b[0]) * 180 / Math.PI; };
  const naprzeciw = (a, b) => Math.abs(Math.abs((((kierunek(a) - kierunek(b)) % 360) + 540) % 360 - 180) - 180) < 0.1;
  for (let i = 0; i < 24 && !naprzeciw(korby[0][0], korby[0][1]); i++) { osie[3].kat = ((osie[3].kat || 0) + 15) % 360; m.zmiana(); }
  for (const ktora of [0, 1]) for (let i = 0; i < 4 && !naprzeciw(korby[0][ktora], korby[1][ktora]); i++) m.obroc(korby[1][ktora]);
  const fazy = () => naprzeciw(korby[0][0], korby[0][1]) && naprzeciw(korby[0][0], korby[1][0]) && naprzeciw(korby[1][0], korby[1][1]);
  if (!fazy()) throw new Error('korby nie stają naprzeciw siebie');
  [-1, 1].forEach((znak, s) => {
    for (const [ktora, ile, nogi] of [[0, 4, [[0, 2, 1], [2, 3, 4]]], [1, 3, [[4, 2, 1]]]]) {
      // czop: oś w otworze korby, wystaje tylko na zewnątrz (oś korby kończy się na korbie — noga przechodzi nad nią)
      const czop = na('os', korby[s][ktora], 'otw:1', { dlugosc: ile });
      { const y = w => { m.ustawParametr(czop, 'wysun', w * (ile - 1)); return m.wSwiecie(czop, m.zaczep(czop, 'poz:0')).p[1] * znak; }; if (y(1) > y(-1)) y(1); }
      for (const [ow, pn, pw] of nogi) {   // oś wahacza, płaszczyzna nogi, płaszczyzna wahacza
        const noga = wsun('belka', czop, P(znak, pn), { dl: dlN }), wahacz = wsun('belka', osie[ow], P(znak, pw), { dl: kw + 1 });
        // kolano (wspólny otwór nogi i wahacza) pod osiami: od razu ustawiamy obie części tak, jak mają stać
        const kolano = przeciecie(xz(czop, 'poz:0'), kn * 20, xz(osie[ow], 'poz:0'), kw * 20)[0];
        celuj(noga, 'otw:' + kn, kolano); celuj(wahacz, 'otw:' + kw, kolano);
        spnijStyk(wahacz, 'otw:' + kw, noga, 'otw:' + kn);
        if (xz(noga, 'otw:' + (dlN - 1))[1] > -100) throw new Error('noga nie stoi stopą w dół');
      }
      wsun('tulejka', czop, P(znak, ile));   // tulejka na końcu czopa trzyma nogi
    }
  });
  if (!fazy()) throw new Error('spinanie nóg przestawiło korby');
  // Wieżyczki. Belka T leży na ścianie w płaszczyźnie korb, ale tylko nad otworami 6–8: korby na osiach 4 i 10 sięgają
  // najdalej półtora modułu od swoich osi, więc jej nie dotykają; środkowy otwór T obejmuje środkową oś (obraca się w nim
  // swobodnie). Pionowa belka 5 jest przypięta do nóżki T dwoma kołkami w płaszczyźnie nóg, wysoko nad nimi.
  const przypnij = (typ, mj, par, dobrze) => {
    const e = m.dodaj(typ, mj, par), wl = m.zaczepy(e).filter(z => z.typ === 'okragly').map(z => z.id);
    for (const zid of wl) for (let o = 0; o < 4; o++) {
      e.zaczep = zid; e.obrot = o; delete e.luz; m.zmiana(); m.kolki(e);
      if (m.elementy.filter(x => x.nalezy === e.id).length === 2 && dobrze(e)) return e;
    }
    throw new Error(`${typ} nie staje na swoim miejscu`);
  };
  const blisko = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1;
  const wieze = {};
  for (const [sc, znak] of [[A, -1], [B, 1]]) {
    const o7 = xz(sc, 'otw:7');
    const T = przypnij('belka-t', strona('belka-t', sc, 'otw:6', {}, znak), {}, t => blisko(xz(t, 'otw:1'), o7) && xz(t, 'noga:2')[1] > o7[1] + 30);
    wieze[znak] = przypnij('belka', strona('belka', T, 'noga:1', { dl: 5 }, znak), { dl: 5 }, b => blisko(xz(b, 'otw:0'), xz(T, 'noga:1')) && blisko(xz(b, 'otw:1'), xz(T, 'noga:2')) && xz(b, 'otw:4')[1] > o7[1] + 90);
  }
  // górna oś: w otworze 3 wieżyczki po stronie silnika, przez drugą wieżyczkę aż do płaszczyzny korby ręcznej
  const hR = P(-strSil, 4), hW = P(strSil, 2), gora = na('os', wieze[strSil], 'otw:3', { dlugosc: (Math.abs(hR - hW) + 2) / 2 });
  { const y = w => { m.ustawParametr(gora, 'wysun', w); return m.wSwiecie(gora, m.zaczep(gora, 'poz:0')).p[1]; }; const L = m.parametry(gora).dlugosc;
    const w = [...Array(4 * L + 1).keys()].map(x => x - 2 * L).find(x => Math.abs(y(x) - (hR + hW) * 5) < 1); if (w === undefined) throw new Error('górna oś nie trafia między wieżyczki'); y(w); }
  wsun('zebatka', gora, 2, { zeby: 40 });
  new Mechanika(m).przelicz();
  if (!fazy()) throw new Error('górna zębatka przestawiła korby');
  const idG = gora.id;
  naped(() => {
    const e = m.silnikNaOs(m.el(idG), { rozmiar: 'sredni', moc: 30 }); if (!e) throw new Error('silnik nie mieści się na wieżyczce');
    if ((m.wSwiecie(e, m.zaczep(e, 'wyjscie')).p[1] - P(strSil, 2) * 10) * strSil < 0) throw new Error('silnik stanął nad ścianami zamiast na zewnątrz');
  }, () => wsun(reka[0], m.el(idG), hR, reka[1]));
});

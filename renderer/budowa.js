// Budowa modelu z planu: listy kroków „ta część, na tej części, w tym miejscu”. Tak układa modele Claude
// („zbuduj mi łódź-pająka”); każdy krok przechodzi przez te same miejsca i sprawdziany co klikanie w oknie.
// Bez okna — działa też w node (sprawdziany).
import { Model } from './model.js';
import { Mechanika } from './mechanika.js';

// plan: { nazwa, kroki: [{ id, typ, na, zaczep, strona, parametry, obrot, lustro, luz }
//                        albo { spnij: { a, zaczepA, stronaA, b, zaczepB, stronaB } }] }
// → { model, nazwa, bledy: [napisy], uwagi: [napisy] } — błędy wracają do autora planu do poprawki
export function wykonaj(kat, plan) {
  const m = new Model(kat), bledy = [], uwagi = [], znane = new Map();
  const kroki = plan && Array.isArray(plan.kroki) ? plan.kroki.slice(0, 80) : null;
  if (!kroki || !kroki.length) return { model: m, nazwa: '', bledy: ['Plan musi mieć listę „kroki” z co najmniej jednym krokiem.'], uwagi };
  kroki.forEach((k, nr) => {
    const gdzie = 'Krok ' + (nr + 1) + (k && k.id ? ' („' + k.id + '”)' : '') + ': ';
    if (k && k.spnij && typeof k.spnij === 'object') {   // spięcie dwóch otworów kołkiem bez tarcia (pętla z dźwigni)
      const s = k.spnij, a = znane.get(String(s.a)), b = znane.get(String(s.b));
      if (!a || !b) { bledy.push(gdzie + 'spięcie wskazuje krok, którego nie ma („' + s.a + '”, „' + s.b + '”).'); return; }
      const otw = (e, zid, st) => m.otworyDoSpiecia(e).find(x => x.z.id === zid && (st === 1 || st === -1 ? x.strona === st : true));
      const oa = otw(a, s.zaczepA, s.stronaA), ob = otw(b, s.zaczepB, s.stronaB);
      if (!oa || !ob) { const lista = e => [...new Set(m.otworyDoSpiecia(e).map(x => x.z.id + (x.strona ? ' (strona ' + x.strona + ')' : '')))].slice(0, 30).join(', '); bledy.push(gdzie + 'nie ma wolnego otworu do spięcia. Wolne otwory „' + s.a + '”: ' + lista(a) + '; „' + s.b + '”: ' + lista(b) + '.'); return; }
      if (Math.abs(oa.n[0] * ob.n[0] + oa.n[1] * ob.n[1] + oa.n[2] * ob.n[2]) < 0.99) { bledy.push(gdzie + 'te otwory nie są równoległe — kołek ich nie połączy.'); return; }
      const sp = m.spnij(oa, ob), mech = new Mechanika(m); mech.przelicz();
      if (mech.konflikty.some(x => x.rodzaj === 'spiecie')) { m.rozepnij(sp.id); bledy.push(gdzie + 'te otwory się nie spotkają — części są za krótkie albo żadna się nie obraca (dodaj "luz": true).'); }
      return;
    }
    if (!k || typeof k.typ !== 'string' || !m.czesc({ typ: k.typ }) || (m.czesc({ typ: k.typ }).lacznik && k.typ !== 'os')) { bledy.push(gdzie + 'nieznana część „' + (k && k.typ) + '”.'); return; }
    const par = k.parametry && typeof k.parametry === 'object' ? k.parametry : undefined;
    let e;
    try {
      if (k.na === undefined || k.na === null) {
        if (m.elementy.length) { bledy.push(gdzie + 'tylko pierwsza część może nie mieć pola „na”.'); return; }
        e = m.dodaj(k.typ, null, par);
      } else {
        // „b.os” wskazuje oś, na której siedzi część b (np. koło dodane parą)
        const [idR, czlon] = String(k.na).split('.'), r0 = znane.get(idR), r = r0 && czlon === 'os' ? m.el(r0.rodzic) : r0;
        if (!r || (czlon === 'os' && r.typ !== 'os')) { bledy.push(gdzie + 'nie ma wcześniejszego kroku o id „' + k.na + '”.'); return; }
        const strona = k.strona === 1 || k.strona === -1 ? k.strona : undefined, wolne = m.miejsca(k.typ, null, par).filter(x => x.el === r);
        const mj = wolne.find(x => x.z.id === k.zaczep && (strona ? x.strona === strona : !x.strona)) || (!strona && wolne.find(x => x.z.id === k.zaczep));
        if (!mj) {
          const lista = [...new Set(wolne.map(x => x.z.id + (x.strona ? ' (strona ' + x.strona + ')' : '')))];
          bledy.push(gdzie + 'miejsce „' + k.zaczep + '” na „' + k.na + '” nie istnieje, jest zajęte albo nie pasuje do części „' + k.typ + '”. ' + (lista.length ? 'Wolne miejsca dla tej części: ' + lista.slice(0, 40).join(', ') + (lista.length > 40 ? '…' : '') + '.' : 'Na tej części nie ma dla niej żadnego wolnego miejsca.'));
          return;
        }
        e = m.dodaj(k.typ, mj, par);
        for (let i = ((Math.round(+k.obrot) || 0) % 4 + 4) % 4; i > 0; i--) m.obroc(e);
        if (typeof k.luz === 'boolean' && m.naKolkach(e)) m.ustawLuz(e, k.luz);
        if (k.lustro === true && m.lustro(e) === false) uwagi.push(gdzie + 'lustro się nie udało — po drugiej stronie nie ma wolnego miejsca.');
      }
    } catch (err) { bledy.push(gdzie + err.message + '.'); return; }
    if (typeof k.id === 'string' && k.id) znane.set(k.id, e);
  });
  new Mechanika(m).przelicz();   // zęby w luki, pętle domknięte — model zapisuje się już ustawiony
  // kolizje i zgubione miejsca: wracają jako błędy do poprawki (program sam by tylko ostrzegł)
  const nazwij = id => { const e = m.el(id), k = [...znane].find(([, v]) => v === e); return (k ? '„' + k[0] + '” ' : '') + '(' + e.typ + ')'; };
  const zgub = [...m.uklad()].filter(([id, u]) => u.ostrzezenia.length && !m.czesc(m.el(id)).lacznik).map(([id, u]) => nazwij(id) + ': ' + u.ostrzezenia.join(' '));
  if (zgub.length) bledy.push('Części źle przypięte: ' + [...new Set(zgub)].slice(0, 8).join('; ') + '.');
  const koliz = [...m.uwagi()].filter(([id, t]) => t.length && !m.czesc(m.el(id)).lacznik).map(([id, t]) => nazwij(id) + ': ' + t.join(' '));
  if (koliz.length) bledy.push('Części wchodzą w siebie albo są za duże: ' + koliz.slice(0, 12).join('; ') + '. Przesuń je, zmniejsz albo usuń.');
  return { model: m, nazwa: plan && typeof plan.nazwa === 'string' ? plan.nazwa.slice(0, 40) : '', bledy, uwagi };
}

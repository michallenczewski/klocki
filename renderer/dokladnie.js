// Dokładne sprawdzenie miejsc dla części „w ręce”: szybkie sprawdzenie w modelu (pudełka, uwagi) przepuszcza czasem
// części, które na prawdziwych bryłach w siebie wchodzą (zgłoszenie 3.12.2026: zderzak przy kole). Tu każde miejsce
// sprawdzamy bryłami: nowa część (z jej kołkami i osiami) stawiana na kopii modelu nie może mieć z żadną inną częścią
// więcej niż prog mm³ wspólnej objętości. Bez okna — w oknie bryły liczy wątek, w node (sprawdziany) Manifold wprost.
//
//   bryla(model, el) → { v, t } siatka elementu w jego układzie (null — nie da się policzyć: element pomijamy)
//   przetnij(A, B) → mm³ wspólnej objętości; A, B = { v, t, m }
import { Model } from './model.js';
import { Mechanika } from './mechanika.js';

export const PROG = 12;   // mm³: mniej to styk ścianek, więcej to kolizja

// pary, których nie sprawdzamy: kołek z częścią, którą trzyma, oś z częścią na niej, silnik z osią w wyjściu, dwie osie
function wolno(m, a, b, zaz) {
  // rodzic z dzieckiem też sprawdzamy: przypięte części stykają się ścianą (zero wspólnej objętości), wchodzić nie mogą
  if (a.nalezy === b.id || b.nalezy === a.id) return true;
  if ((a.rodzic === b.id && b.typ === 'os') || (b.rodzic === a.id && a.typ === 'os')) return true;   // część na osi
  // zazębione zębatki NIE są zwolnione: dobre zazębienie ma najwyżej kilka mm³ wspólnej objętości (zęby się mijają),
  // a zębatka postawiona korpusem w drugiej — setki (zgłoszenie 3.12.2026: zębatka koronowa w zębatce 40)
  const ca = m.czesc(a), cb = m.czesc(b);
  if ((ca.silnik && m.osSilnika(a) === b) || (cb.silnik && m.osSilnika(b) === a)) return true;
  if (a.typ === 'os' && b.typ === 'os') return true;
  return false;
}

// czy nowa część postawiona w miejscu mj wchodzi w coś (true — zła)
export async function koliduje(model, typ, par, mj, { bryla, przetnij, prog = PROG, przenies = null, przerwij = () => false }) {
  const m2 = new Model(model.kat); m2.scisle = model.scisle; m2.zPliku(model.doPliku());
  const byly = new Set(m2.elementy.map(e => e.id));
  let nowe;
  try {
    const mj2 = { ...mj, el: m2.el(mj.el.id) };
    if (przenies != null) { const e = m2.el(przenies); if (!e || !m2.przenies(e, mj2)) return true; nowe = new Set(m2.galaz(e.id)); }
    else { m2.dodaj(typ, mj2, par); nowe = new Set(m2.elementy.filter(e => !byly.has(e.id)).map(e => e.id)); }
  } catch (e) { return true; }
  const mech = new Mechanika(m2); mech.przelicz();
  const zaz = new Set(mech.zazebienia.flatMap(z => [z.A.id + '|' + z.B.id, z.B.id + '|' + z.A.id]));
  const u = m2.uklad(), liczy = e => !m2.czesc(e).lacznik || e.typ === 'os';
  const pud = new Map(); for (const e of m2.elementy) if (liczy(e)) { const p = e.typ === 'os' ? null : m2.pudlo(e); pud.set(e.id, p); }
  const osPudlo = e => { const mo = u.get(e.id).m, L = m2.parametry(e).dlugosc * 10, c = [mo[12], mo[13], mo[14]], a = [mo[4], mo[5], mo[6]]; return { min: c.map((v, i) => v - Math.abs(a[i]) * L - 6), max: c.map((v, i) => v + Math.abs(a[i]) * L + 6) }; };
  const pudlo = e => (e.typ === 'os' ? osPudlo(e) : pud.get(e.id));
  const siatki = new Map(), siatka = async e => { if (!siatki.has(e.id)) siatki.set(e.id, await bryla(m2, e)); return siatki.get(e.id); };
  for (const a of m2.elementy) {
    if (!nowe.has(a.id) || !liczy(a)) continue;
    const pa = pudlo(a); if (!pa) continue;
    for (const b of m2.elementy) {
      if (nowe.has(b.id) || !liczy(b) || wolno(m2, a, b, zaz)) continue;
      const pb = pudlo(b); if (!pb || [0, 1, 2].some(i => pa.min[i] > pb.max[i] - 0.5 || pb.min[i] > pa.max[i] - 0.5)) continue;
      if (przerwij()) return false;
      const sa = await siatka(a), sb = await siatka(b); if (!sa || !sb) continue;
      if (await przetnij({ ...sa, m: u.get(a.id).m }, { ...sb, m: u.get(b.id).m }) > prog) return true;
    }
  }
  return false;
}

// lista miejsc bez tych, w których część wchodzi w inne (kolejność zostaje)
export async function dokladneMiejsca(model, typ, par, lista, opcje) {
  const out = [];
  // przerwij(): ręka się zmieniła — dalsze sprawdzanie nie ma sensu (wątek brył ma ważniejsze rzeczy do liczenia)
  for (const mj of lista) { if (opcje.przerwij && opcje.przerwij()) return null; if (!(await koliduje(model, typ, par, mj, opcje))) out.push(mj); }
  return out;
}

// Tryb „Do druku”: przygotowanie części (bryły z wątku → pozycja do druku → płyty), panel, podglądy płyt i eksport.
import { $, zagraj, toast, segInit } from './ui.js';
import { doDruku, masa, uloz, mf3, stl, STOL, MARGINES } from './druk.js';
import { goraDruku } from './katalog.js';

export function drukOkno({ model, kat, bryly, viewer, api, store, nazwaModelu, poZmianie }) {
  let czesci = [], bledy = [], plyt = 0, nr = 0, bieg = 0, gotowe = false, aktywny = false;
  let drukuj = {}; try { drukuj = JSON.parse(store.get('drukuj', '{}')) || {}; } catch (e) {}
  // elektryki nie drukujemy: silniki, serwa, skrzynki baterii, huby (kategoria „silniki” na półce)
  const doDrukuLego = typ => !((kat.kategorie || []).find(k => k.id === 'silniki') || { czesci: [] }).czesci.includes(typ) && !kat.czesci[typ].silnik;
  const nazwaLacznika = e => _t(model.czesc(e).nazwa) + (e.typ === 'os' ? ' ' + model.parametry(e).dlugosc : '');

  async function przygotuj() {
    const moj = ++bieg; gotowe = false; rysujPanel();
    const grupy = new Map();
    for (const e of model.elementy) {
      const c = model.czesc(e), par = model.parametry(e);
      let klucz, dane, gora = [0, 0, 1], nazwa;
      if (c.lacznik) { if (!drukuj[e.typ]) continue; klucz = bryly.klucz('L:' + e.typ, par); dane = () => ({ lacznik: { typ: e.typ, par } }); nazwa = nazwaLacznika(e); }
      // klocek LEGO, którego nie ma w pudle, też można wydrukować (silników i zasilania — nie)
      else if (c.pochodzenie === 'lego') { if (!drukuj['cz:' + e.typ] || !doDrukuLego(e.typ)) continue; klucz = bryly.klucz('D:' + e.typ, par); gora = goraDruku(c); dane = () => ({ prymitywy: model.bryla(e), zaczepy: model.zaczepy(e), gora }); nazwa = _t(c.nazwa); }
      else { klucz = bryly.klucz(e.typ, par); gora = goraDruku(c); dane = () => ({ prymitywy: model.bryla(e), zaczepy: model.zaczepy(e), gora }); nazwa = _t(c.nazwa); }
      const g = grupy.get(klucz); if (g) g.ile++; else grupy.set(klucz, { klucz, dane, gora, nazwa, ile: 1, lacznik: !!c.lacznik });
    }
    const lista = [...grupy.values()], wyniki = await Promise.all(lista.map(g => bryly.czekaj(g.klucz, g.dane)));
    if (moj !== bieg) return;
    viewer.zwolnijPlyte(czesci); czesci = []; bledy = [];
    lista.forEach((g, i) => {
      const r = wyniki[i]; if (!r) { bledy.push(g.nazwa); return; }
      const d = doDruku(r.calosc, g.gora);
      czesci.push({ nazwa: g.nazwa, lacznik: g.lacznik, druk: d, masa: masa(r.objetosc, r.pole), sztuki: Array.from({ length: g.ile }, () => ({ sx: d.sx, sy: d.sy, sz: d.sz })) });
    });
    plyt = uloz(czesci.flatMap(c => c.sztuki)); nr = Math.max(0, Math.min(nr, plyt - 1));
    gotowe = true; rysuj();
  }

  function rysuj() {
    if (!aktywny) return;
    viewer.pokazPlyte(czesci, nr); rysujPlyty(); rysujPanel(); if (poZmianie) poZmianie();
  }
  const SVGNS = 'http://www.w3.org/2000/svg';
  function rysujPlyty() {
    const n = $('#plyty'); n.textContent = ''; n.hidden = !aktywny || plyt < 2;
    for (let i = 0; i < plyt; i++) {
      const b = document.createElement('button'), s = document.createElementNS(SVGNS, 'svg'), k = document.createElement('span');
      b.className = 'pl' + (i === nr ? ' on' : ''); b.setAttribute('aria-label', _t('Płyta') + ' ' + (i + 1)); b.setAttribute('aria-pressed', String(i === nr));
      s.setAttribute('viewBox', `${-STOL / 2 - 4} ${-STOL / 2 - 4} ${STOL + 8} ${STOL + 8}`); s.setAttribute('aria-hidden', 'true');
      const tlo = document.createElementNS(SVGNS, 'rect');
      for (const [a, v] of [['x', -STOL / 2], ['y', -STOL / 2], ['width', STOL], ['height', STOL], ['rx', 10], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', 5], ['opacity', .45]]) tlo.setAttribute(a, v);
      s.append(tlo);
      for (const c of czesci) for (const x of c.sztuki) if (x.plyta === i) {
        const r = document.createElementNS(SVGNS, 'rect');
        for (const [a, v] of [['x', x.x - x.w / 2], ['y', -x.y - x.h / 2], ['width', x.w], ['height', x.h], ['rx', 4], ['fill', x.zaDuza ? 'var(--warn)' : 'currentColor']]) r.setAttribute(a, v);
        s.append(r);
      }
      k.className = 'mono'; k.textContent = i + 1; b.append(s, k);
      b.onclick = () => { nr = i; rysuj(); };
      n.append(b);
    }
  }
  function laczniki() {   // rodzaje łączników w modelu: [{ typ, nazwa, ile }]
    const m = new Map();
    for (const e of model.elementy) { if (!model.czesc(e).lacznik) continue; const n = nazwaLacznika(e), x = m.get(n); if (x) x.ile++; else m.set(n, { typ: e.typ, nazwa: n, ile: 1 }); }
    return [...m.values()];
  }
  function rysujPanel() {
    if (!aktywny) return;
    const sztuk = czesci.reduce((a, c) => a + c.sztuki.length, 0);
    $('#dIle').textContent = gotowe ? (plyt ? _ile(plyt, 'płyta', 'płyty', 'płyt') : '') : _t('liczę…');
    $('#dMasa').textContent = gotowe && sztuk ? '≈ ' + Math.max(1, Math.round(czesci.reduce((a, c) => a + c.masa * c.sztuki.length, 0))) + ' g' : '–';
    const o = $('#dOstrz'); o.textContent = '';
    const ostrz = t => { const d = document.createElement('div'); d.className = 'ostrz'; d.textContent = t; o.append(d); };
    if (gotowe && !sztuk && !bledy.length) { const d = document.createElement('div'); d.className = 'mono'; d.textContent = _t('Nie ma nic do druku'); o.append(d); }
    for (const c of czesci) if (c.sztuki.some(s => s.zaDuza)) ostrz(c.nazwa + ': ' + _t('nie mieści się na stole') + ' ' + STOL + ' × ' + STOL + ' mm');
    for (const b of bledy) ostrz(b + ': ' + _t('nie udało się policzyć bryły'));
    const l = $('#dLaczniki'); l.textContent = '';
    const lk = laczniki();
    if (lk.length) { const h = document.createElement('div'); h.className = 'gh'; h.textContent = _t('Łączniki'); l.append(h); }
    for (const x of lk) {
      const w = document.createElement('div'), n = document.createElement('span'), i = document.createElement('span'), s = document.createElement('div');
      w.className = 'lk'; n.className = 'n'; n.textContent = x.nazwa; i.className = 'mono'; i.textContent = '×' + x.ile; s.className = 'seg'; s.setAttribute('role', 'group'); s.setAttribute('aria-label', x.nazwa);
      for (const [v, t] of [[false, 'Kupię'], [true, 'Drukuj']]) {
        const b = document.createElement('button'); b.textContent = _t(t); b.classList.toggle('on', !!drukuj[x.typ] === v); b.setAttribute('aria-pressed', String(!!drukuj[x.typ] === v));
        b.onclick = () => { if (!!drukuj[x.typ] === v) return; drukuj[x.typ] = v; store.set('drukuj', JSON.stringify(drukuj)); przygotuj(); };
        s.append(b);
      }
      w.append(n, i, s); l.append(w); segInit(s);
    }
    // klocki LEGO: z pudła albo — gdy brakuje — do druku (przełącznik dla całego rodzaju klocka)
    const pud = new Map();
    for (const e of model.elementy) { const c = model.czesc(e); if (c.lacznik || c.pochodzenie !== 'lego') continue; const par = model.parametry(e), n = _t(c.nazwa) + ' ' + Object.values(par).filter(v => typeof v === 'number').join(' × '); const x = pud.get(n); if (x) x.ile++; else pud.set(n, { typ: e.typ, ile: 1 }); }
    if (pud.size) { const h = document.createElement('div'); h.className = 'gh'; h.textContent = _t('Klocki LEGO'); l.append(h); }
    for (const [n, x] of pud) {
      const w = document.createElement('div'), a = document.createElement('span'), i = document.createElement('span'); w.className = 'lk'; a.className = 'n'; a.textContent = n; i.className = 'mono'; i.textContent = '×' + x.ile; w.append(a, i);
      if (doDrukuLego(x.typ)) {
        const sg = document.createElement('div'), kl = 'cz:' + x.typ; sg.className = 'seg'; sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', n);
        for (const [v, t] of [[false, 'Mam'], [true, 'Drukuj']]) {
          const b = document.createElement('button'); b.textContent = _t(t); b.classList.toggle('on', !!drukuj[kl] === v); b.setAttribute('aria-pressed', String(!!drukuj[kl] === v));
          b.onclick = () => { if (!!drukuj[kl] === v) return; drukuj[kl] = v; store.set('drukuj', JSON.stringify(drukuj)); przygotuj(); };
          sg.append(b);
        }
        w.append(sg); l.append(w); segInit(sg);
      } else l.append(w);
    }
    $('#stlIle').textContent = gotowe && czesci.length ? _ile(czesci.length, 'plik', 'pliki', 'plików') : '';
    $('#stlBtn').disabled = !gotowe || !czesci.length; $('#listaBtn').hidden = !lk.some(x => !drukuj[x.typ]);
  }

  async function zapisz3mf(b) {
    if (!gotowe || !czesci.length) { if (b) zagraj(b, 'nie'); toast(_t(gotowe ? 'Nie ma nic do druku' : 'Jeszcze liczę bryły')); return false; }
    const n = nazwaModelu();
    const r = plyt === 1 ? await api.export3mf(n, mf3(czesci, 0)) : await api.exportFiles(Array.from({ length: plyt }, (x, i) => ({ name: n + ' – ' + _t('płyta') + ' ' + (i + 1), ext: '3mf', data: mf3(czesci, i) })));
    return wynik(r, plyt === 1 ? null : plyt);
  }
  async function zapiszStl() {
    if (!gotowe || !czesci.length) return false;
    return wynik(await api.exportFiles(czesci.map(c => ({ name: c.nazwa + (c.sztuki.length > 1 ? ' ×' + c.sztuki.length : ''), ext: 'stl', data: stl(c.druk) }))), czesci.length);
  }
  function wynik(r, ile) {
    if (!r) return false;
    if (r.error) { toast(_t('Nie udało się zapisać pliku')); return false; }
    toast(_t('Zapisano') + ': ' + (ile ? _ile(ile, 'plik', 'pliki', 'plików') : r.name)); return true;
  }
  $('#stlBtn').onclick = zapiszStl;
  $('#listaBtn').onclick = async () => {
    const t = laczniki().filter(x => !drukuj[x.typ]).map(x => x.nazwa + ' ×' + x.ile).join('\n');
    try { await navigator.clipboard.writeText(t); toast(_t('Skopiowano listę')); } catch (e) { toast(t.replace(/\n/g, ', ')); }
  };

  return {
    wejdz() { aktywny = true; $('#drukPanel').hidden = false; przygotuj(); },
    wyjdz() { aktywny = false; bieg++; $('#drukPanel').hidden = true; $('#plyty').hidden = true; viewer.zwolnijPlyte(czesci); czesci = []; gotowe = false; },
    odswiez() { if (aktywny) przygotuj(); },
    jezyk() { if (aktywny) przygotuj(); },
    zapisz3mf, zapiszStl,
    plyta(i) { if (i >= 0 && i < plyt) { nr = i; rysuj(); } },
    ustawDrukuj(typ, v) { drukuj[typ] = !!v; store.set('drukuj', JSON.stringify(drukuj)); return przygotuj(); },
    stan: () => ({ aktywny, gotowe, plyt, nr, czesci: czesci.length, sztuk: czesci.reduce((a, c) => a + c.sztuki.length, 0), bledy: [...bledy], zaDuze: czesci.filter(c => c.sztuki.some(s => s.zaDuza)).map(c => c.nazwa),
      uklad: czesci.flatMap(c => c.sztuki.map(s => ({ nazwa: c.nazwa, plyta: s.plyta, x: s.x, y: s.y, w: s.w, h: s.h }))), pole: STOL - 2 * MARGINES }),
    gotowe: async () => { for (let i = 0; i < 200 && aktywny && !gotowe; i++) await new Promise(r => setTimeout(r, 50)); return gotowe; },
  };
}

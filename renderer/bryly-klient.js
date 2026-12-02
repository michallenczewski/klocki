// Bryły części liczone w wątku, z pamięcią wyników. Okno najpierw pokazuje szybki podgląd z prostych kształtów,
// a gdy bryła jest gotowa, podmienia go (onGotowe). Ten sam wynik służy potem do druku i eksportu.
import { DOPASOWANIE } from './bryly.js';

export class Bryly {
  constructor(onGotowe) {
    this.onGotowe = onGotowe; this.wyniki = new Map(); this.czeka = new Map(); this.nr = 0; this.watek = null; this.padl = false;
    this.dopasowanie = { ...DOPASOWANIE };
  }
  start() {
    if (this.watek || this.padl) return;
    try {
      this.watek = new Worker(new URL('./bryly-watek.js', import.meta.url), { type: 'module' });
      this.watek.onmessage = e => this.odbierz(e.data);
      this.watek.onerror = () => { this.padl = true; try { this.watek.terminate(); } catch (e) {} this.watek = null; for (const c of this.czeka.values()) { this.wyniki.set(c.klucz, false); c.koniec(null); } this.czeka.clear(); if (this.onGotowe) this.onGotowe(null, 'wątek brył się nie uruchomił'); };
    } catch (e) { this.padl = true; }
  }
  klucz(typ, par) { return typ + JSON.stringify(par) + JSON.stringify(this.dopasowanie); }
  // gotowy wynik albo null (wtedy zamawia liczenie); dane() podaje { prymitywy, zaczepy, gora } dopiero, gdy trzeba
  wez(klucz, dane) {
    const w = this.wyniki.get(klucz); if (w !== undefined) return w;
    this.zamow(klucz, dane); return null;
  }
  // obietnica wyniku (do druku i eksportu); null, gdy bryły nie da się policzyć
  czekaj(klucz, dane) {
    const w = this.wyniki.get(klucz); if (w !== undefined) return Promise.resolve(w);
    return this.zamow(klucz, dane);
  }
  zamow(klucz, dane) {
    for (const c of this.czeka.values()) if (c.klucz === klucz) return c.obietnica;
    this.start();
    if (!this.watek) { this.wyniki.set(klucz, false); return Promise.resolve(null); }
    const nr = ++this.nr, c = { klucz };
    c.obietnica = new Promise(r => { c.koniec = r; });
    this.czeka.set(nr, c);
    this.watek.postMessage({ nr, ...dane(), dopasowanie: this.dopasowanie });
    return c.obietnica;
  }
  odbierz({ nr, wynik, blad }) {
    const c = this.czeka.get(nr); if (!c) return; this.czeka.delete(nr);
    if (this.wyniki.size > 400) this.wyniki.clear();
    this.wyniki.set(c.klucz, wynik && !wynik.blad ? wynik : false);   // false: nie da się policzyć, zostaje podgląd
    c.koniec(wynik && !wynik.blad ? wynik : null);
    if (this.onGotowe) this.onGotowe(c.klucz, blad || (wynik && wynik.blad) || null);
  }
  ustawDopasowanie(d) { this.dopasowanie = { ...DOPASOWANIE, ...d }; this.wyniki.delete('probka'); }
}

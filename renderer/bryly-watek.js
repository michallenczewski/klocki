// Wątek liczący bryły (Manifold). Okno wysyła { nr, prymitywy, zaczepy, gora, dopasowanie }, wątek odsyła { nr, wynik }
// albo { nr, blad }. Tylko ten plik potrzebuje w CSP zgody na WebAssembly (nagłówek w main.js).
import { zbuduj, lacznik, probka, manifold, przeciecie, osSiatka } from './bryly.js';
let kolej = Promise.resolve();
onmessage = e => {
  const { nr, prymitywy, zaczepy, gora, dopasowanie, lacznik: lk, probka: pr, przeciecie: pc, os } = e.data;
  kolej = kolej.then(async () => {
    try {
      const w = await manifold();
      if (pc) { postMessage({ nr, wynik: { objetosc: przeciecie(w, pc.a, pc.b) } }); return; }   // próba zazębienia: tylko liczba
      const wynik = os ? osSiatka(w, os) : pr ? probka(w) : lk ? lacznik(w, lk.typ, lk.par) : zbuduj(w, prymitywy, zaczepy, gora, dopasowanie);
      postMessage({ nr, wynik }, [wynik.calosc.v.buffer, wynik.calosc.t.buffer, ...wynik.role.flatMap(r => [r.v.buffer, r.t.buffer])]);
    } catch (err) { postMessage({ nr, blad: String(err && err.message || err) }); }
  });
};

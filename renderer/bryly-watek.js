// Wątek liczący bryły (Manifold). Okno wysyła { nr, prymitywy, zaczepy, gora, dopasowanie }, wątek odsyła { nr, wynik }
// albo { nr, blad }. Tylko ten plik potrzebuje w CSP zgody na WebAssembly (nagłówek w main.js).
import { zbuduj, manifold } from './bryly.js';
let kolej = Promise.resolve();
onmessage = e => {
  const { nr, prymitywy, zaczepy, gora, dopasowanie } = e.data;
  kolej = kolej.then(async () => {
    try {
      const w = await manifold(), wynik = zbuduj(w, prymitywy, zaczepy, gora, dopasowanie);
      postMessage({ nr, wynik }, [wynik.calosc.v.buffer, wynik.calosc.t.buffer, ...wynik.role.flatMap(r => [r.v.buffer, r.t.buffer])]);
    } catch (err) { postMessage({ nr, blad: String(err && err.message || err) }); }
  });
};

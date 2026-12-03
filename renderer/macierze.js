// Macierze 4 × 4 zapisane kolumnami (jak w three.js). Kąty w stopniach. Z Majstra (MIT), z dodatkami.
const R = Math.PI / 180;
export const JEDN = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const przesun = (x, y, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export function razy(...ms) {
  return ms.reduce((a, b) => { const o = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return o; });
}
export const punkt = (m, [x, y, z]) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
export const kierunek = (m, [x, y, z]) => [0, 1, 2].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z);
// obrót o kąt (stopnie) wokół osi przez początek układu; oś: wektor jednostkowy
export function obrot([x, y, z], kat) {
  const c = Math.cos(kat * R), s = Math.sin(kat * R), t = 1 - c;
  // dokładne zera i jedynki dla wielokrotności 90°, żeby położenia w rastrze nie płynęły
  const q = v => (Math.abs(v) < 1e-12 ? 0 : Math.abs(v - 1) < 1e-12 ? 1 : Math.abs(v + 1) < 1e-12 ? -1 : v);
  return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0,
    t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0,
    t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1].map(q);
}
export const OSIE = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const krzyz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const skal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// obrót, który kieruje wektor a na wektor b (oba jednostkowe)
export function zWektoraNaWektor(a, b) {
  const d = skal(a, b);
  if (d > 1 - 1e-9) return JEDN.slice();
  if (d < -1 + 1e-9) {   // przeciwne: pół obrotu wokół osi prostopadłej — poziomy kierunek odwracamy wokół pionu,
    // żeby część przypięta z drugiej strony nie stawała do góry nogami
    if (Math.abs(a[2]) < 1e-6) return obrot([0, 0, 1], 180);
    let o = krzyz(a, [0, 0, 1]); if (Math.hypot(...o) < 1e-6) o = krzyz(a, [1, 0, 0]);
    const l = Math.hypot(...o); return obrot(o.map(v => v / l), 180);
  }
  const o = krzyz(a, b), l = Math.hypot(...o);
  return obrot(o.map(v => v / l), Math.atan2(l, d) / R);
}
export function odwroc(m) {   // tylko obrót + przesunięcie (bez skali)
  const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1];
  const t = punkt(r, [m[12], m[13], m[14]]);
  r[12] = -t[0]; r[13] = -t[1]; r[14] = -t[2]; return r;
}

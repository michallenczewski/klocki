// Wspólne reakcje interfejsu: wciśnięcie, „tak / nie”, podpowiedzi, zakładki, menu i komunikat u dołu okna.
// Z Majstra (MIT); liczby i kolejność według rodzina/wzorzec_przyciskow.html i WYTYCZNE_INTERAKCJE.md.
export const $ = s => document.querySelector(s);
export const isMac = window.api.platform === 'darwin';

// 'mod+shift+S' → ⇧⌘S na Macu, Ctrl+Shift+S na Windows
export function keyText(k) {
  const p = k.split('+');
  if (!isMac) return p.map(x => ({ mod: 'Ctrl', shift: 'Shift', alt: 'Alt', Backspace: 'Delete' })[x] || x).join('+');
  return (p.includes('alt') ? '⌥' : '') + (p.includes('shift') ? '⇧' : '') + (p.includes('mod') ? '⌘' : '') + p.filter(x => !/^(mod|shift|alt)$/.test(x)).map(x => ({ Backspace: '⌫' })[x] || x).join('');
}

export function zagraj(b, klasa) { b.classList.remove('tak', 'nie', 'wlacz', 'wylacz'); void b.offsetWidth; b.classList.add(klasa); }

// Wciśnięcie: klasa .wcis zamiast :active, trzymana co najmniej 90 ms
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('.ib, .tb, .act, .pk, .pl, .glowny, .menu button, .seg > button'); if (!b || e.button || b.disabled) return;
  b.classList.add('wcis'); const t0 = performance.now();
  const up = () => { removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    setTimeout(() => b.classList.remove('wcis'), Math.max(0, 90 - (performance.now() - t0))); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
// „tak” po kliknięciu przycisku z tekstem
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.tb, .act, .glowny'); if (b && !b.disabled) zagraj(b, 'tak'); });
// przycisk kliknięty myszą nie zatrzymuje fokusu klawiatury
document.addEventListener('click', e => {
  if (e.detail === 0) return;
  const b = e.target.closest && e.target.closest('button');
  if (b && document.activeElement === b) b.blur();
}, true);

/* ---------- podpowiedzi: data-tip (nazwa), data-key (skrót), data-tip2 (dopisek już przetłumaczony) ---------- */
let hintT = 0, hintEl = null, hintLast = 0;
function hintShow(el) {
  const h = $('#hint'); h.textContent = '';
  const n = document.createElement('span'); n.textContent = _t(el.dataset.tip) + (el.dataset.tip2 ? ' · ' + el.dataset.tip2 : ''); h.append(n);
  if (el.dataset.key) { const k = document.createElement('kbd'); k.textContent = keyText(el.dataset.key); h.append(k); }
  h.classList.add('on');
  const r = el.getBoundingClientRect(), w = h.offsetWidth, hh = h.offsetHeight;
  // przy półce podpowiedź stoi z prawej strony przycisku, gdzie indziej pod nim (albo nad, gdy brak miejsca)
  if (el.classList.contains('pk')) { h.style.left = (r.right + 8) + 'px'; h.style.top = (r.top + r.height / 2 - hh / 2) + 'px'; return; }
  const below = r.bottom + 8 + hh < innerHeight;
  h.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px';
  h.style.top = (below ? r.bottom + 6 : r.top - hh - 6) + 'px';
}
export function hintHide() { clearTimeout(hintT); if (hintEl) hintLast = Date.now(); hintEl = null; $('#hint').classList.remove('on'); }
document.addEventListener('pointerover', e => {
  const el = e.target.closest && e.target.closest('.ib[data-tip], .pk[data-tip]'); if (!el || el === hintEl) return;
  hintHide(); hintEl = el;
  hintT = setTimeout(() => { if (hintEl === el) hintShow(el); }, Date.now() - hintLast < 400 ? 0 : 500);
});
document.addEventListener('pointerout', e => { const el = e.target.closest && e.target.closest('.ib, .pk'); if (el && el === hintEl && !el.contains(e.relatedTarget)) hintHide(); });
addEventListener('pointerdown', hintHide, true); addEventListener('wheel', hintHide, { passive: true });

/* ---------- zakładki ---------- */
// wspólny wskaźnik przeskakuje pod przycisk z klasą .on (wytyczne układu, punkt 3)
export function segInit(seg) {
  const ind = document.createElement('div'); ind.className = 'ind cicho'; seg.prepend(ind); let first = true;
  const move = () => {
    const on = seg.querySelector(':scope > button.on'); ind.style.opacity = on ? 1 : 0; if (!on || !on.offsetWidth) return;
    ind.style.width = on.offsetWidth + 'px'; ind.style.transform = `translateX(${on.offsetLeft}px)`;
    if (first) { first = false; requestAnimationFrame(() => requestAnimationFrame(() => ind.classList.remove('cicho'))); }
  };
  new MutationObserver(move).observe(seg, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
  new ResizeObserver(() => { ind.classList.add('cicho'); move(); requestAnimationFrame(() => ind.classList.remove('cicho')); }).observe(seg);
  move();
}

/* ---------- menu ---------- */
// Wiersz: '-' (kreska), { info } (przygaszony napis) albo { t, f, k, on, acc }
const menu = $('#menu'); let menuFor = null;
export const menuOpen = () => !menu.hidden;
export function closeMenu(focusBack) {
  if (menu.hidden) return;
  const b = menuFor, inside = menu.contains(document.activeElement);
  menu.hidden = true; menuFor = null;
  if (b) { b.setAttribute('aria-expanded', 'false'); if (focusBack && inside) b.focus(); }
}
function fill(rows) {
  menu.textContent = '';
  for (const r of rows) {
    if (r === '-' || r.info) { const d = document.createElement('div'); d.className = r === '-' ? 'msep' : 'info'; if (r.info) d.textContent = r.info; menu.append(d); continue; }
    const b = document.createElement('button'), s = document.createElement('span'), k = document.createElement('kbd');
    s.textContent = r.t; k.textContent = r.on ? '✓' : r.k ? keyText(r.k) : ''; b.append(s, k);
    b.setAttribute('role', r.on === undefined ? 'menuitem' : 'menuitemradio'); if (r.on !== undefined) b.setAttribute('aria-checked', String(r.on));
    if (r.acc) b.className = 'acc';
    b.onclick = e => { closeMenu(e.detail === 0); r.f(); };
    menu.append(b);
  }
}
function place() {
  const r = menuFor.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left < innerWidth / 2 ? r.left : r.right - w)) + 'px';
  // menu z górnego paska stoi na wysokości pływających paneli (64 px)
  menu.style.top = (menuFor.closest('header') ? 64 : r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
}
export function toggleMenu(btn, rows, keyboard) {
  if (menuFor === btn) { closeMenu(); return; }
  closeMenu(); menuFor = btn; btn.setAttribute('aria-expanded', 'true');
  fill(rows); menu.hidden = false; place();
  if (keyboard) menu.querySelector('button').focus();
}
export function refreshMenu(btn, rows) {
  if (menuFor !== btn) return;
  const i = [...menu.querySelectorAll('button')].indexOf(document.activeElement);
  fill(rows); place();
  if (i >= 0) { const bs = menu.querySelectorAll('button'); bs[Math.min(i, bs.length - 1)].focus(); }
}
document.addEventListener('pointerdown', e => { if (menuOpen() && !menu.contains(e.target) && !menuFor.contains(e.target)) closeMenu(); }, true);
addEventListener('resize', () => closeMenu());
addEventListener('blur', () => closeMenu());
menu.addEventListener('keydown', e => {
  if (e.key === 'Tab') { closeMenu(true); e.preventDefault(); return; }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const bs = [...menu.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
  bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); e.preventDefault();
});

/* ---------- komunikat u dołu okna ---------- */
let toastT = 0;
export function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600); }

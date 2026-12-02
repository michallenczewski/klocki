// Napisy: w kodzie po polsku, przez _t(); wersja angielska w lang/en.js. Domyślnie polski, zmiana w ustawieniach.
// Nazwy części i parametrów z katalogu też przechodzą przez _t.
'use strict';
let _lang = 'pl';
try { if (localStorage.getItem('klocki.lang') === 'en') _lang = 'en'; } catch (e) {}
function _t(s) { return _lang === 'en' && window.KLOCKI_EN && KLOCKI_EN[s] ? KLOCKI_EN[s] : s; }
function setLang(l) {
  _lang = l === 'en' ? 'en' : 'pl';
  try { localStorage.setItem('klocki.lang', _lang); } catch (e) {}
  translateDom();
}
// napisy stałe w HTML: data-t (treść) i data-tip (podpowiedź, zarazem nazwa dla czytnika ekranu)
function translateDom() {
  document.documentElement.lang = _lang;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = _t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-tip]')) el.setAttribute('aria-label', _t(el.dataset.tip));
}
// liczebniki: 1 element, 2–4 elementy, 5 elementów (polski); 1 part / 2 parts (angielski)
function _ile(n, jeden, kilka, wiele) {
  if (_lang === 'en') return n + ' ' + _t(n === 1 ? jeden : wiele);
  const d = n % 10, s = n % 100;
  return n + ' ' + (n === 1 ? jeden : d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele);
}

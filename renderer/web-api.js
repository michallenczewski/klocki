// Wersja przeglądarkowa do testów: ten sam zestaw co preload.js, a pliki żyją w pamięci karty (_pliki: ścieżka → tekst).
// _wybor: odpowiedzi „okienek” w testach; null = anulowano.
'use strict';
if (!window.api) window.api = {
  platform: /Mac/.test(navigator.platform) ? 'darwin' : 'win32', web: true,
  _pliki: new Map(), _ostatnie: [], _eksport: [], _czesci: new Map(), _claude: null,   // _claude: { klucz, odpowiedzi: [] } udaje Claude'a w testach
  _wybor: { open: null, saveAs: 'test.klocki', ask: 'discard', replace: false, fail: false },
  chromeColors() {}, lang() {}, onFullscreen() {},
  async ready() { return { open: null }; },
  async allowRecent(f) { return this._pliki.has(f); },
  async fileOpen() { return this._wybor.open === null ? null : this.fileRead(this._wybor.open); },
  async fileRead(f) { if (!this._pliki.has(f)) return { error: 'nie ma', missing: true }; const t = this._pliki.get(f); return { path: f, name: f, text: t, odcisk: t }; },
  async fileSave(f, text, znany) { if (this._wybor.fail) return { error: 'EPERM' }; const jest = this._pliki.get(f); if (jest !== undefined && jest !== znany && jest !== text && !this._wybor.replace) return null; this._pliki.set(f, text); return { path: f, name: f, odcisk: text }; },
  async fileSaveAs(name, text) { const f = this._wybor.saveAs; return f === null ? null : this.fileSave(f, text, this._pliki.get(f)); },
  async fileCurrent(f) { if (f) this._ostatnie = [{ path: f, name: f, kiedy: Date.now() }, ...this._ostatnie.filter(x => x.path !== f)]; },
  async recents() { return this._ostatnie; }, async fileDropped(f) { this._pliki.set(f.name, await f.text()); return f.name; },
  async askSave() { return this._wybor.ask; },
  async export3mf(name, data) { this._eksport.push({ name: name + '.3mf', data }); return { path: name, name: name + '.3mf' }; },
  async exportFiles(files) { this._eksport.push(...files.map(x => ({ name: x.name + '.' + x.ext, data: x.data }))); return { path: 'folder', name: 'folder', count: files.length }; },
  async claudeStatus() { return { dostepny: !!this._claude, klucz: !!(this._claude && this._claude.klucz), szyfrowanie: true }; },
  async claudeKeySet(k) { if (!this._claude || typeof k !== 'string' || k.length < 20) return { error: 'format' }; this._claude.klucz = true; return { ok: true }; },
  async claudeKeyClear() { if (this._claude) this._claude.klucz = false; return { ok: true }; },
  async claudeAsk(system, messages) { const c = this._claude; if (!c || !c.klucz) return { error: 'klucz' }; c.pytania = (c.pytania || 0) + 1; return c.odpowiedzi.shift() || { error: 'api' }; },
  async partsList() { return [...this._czesci.values()]; },
  async partSave(c) { this._czesci.set(c.id, JSON.parse(JSON.stringify(c))); return { ok: true }; },
  async partDelete(id) { this._czesci.delete(id); return { ok: true }; },
  onOpenPath() {}, onMenuCmd() {},
  async updateGet() { return { state: 'none', current: '0.1.0' }; },
  async updateCheck() { return { state: 'none', current: '0.1.0' }; },
  async updateInstall() { return false; }, onUpdateStatus() {},
};

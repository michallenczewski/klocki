// Klocki — proces główny: okno, pliki .klocki, ustawienia na dysku, menu i aktualizacje.
// Przeniesione z Majstra (MIT), który wziął szkielet z Kajetu. Szczegóły w ARCHITEKTURA.md.
const { app, BrowserWindow, ipcMain, shell, net, nativeTheme, Menu, screen, dialog, protocol, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const { spawn } = require('child_process');
const crypto = require('crypto');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');

// sprawdzian programu działa na osobnych, tymczasowych ustawieniach
if (process.env.KLOCKI_DANE) app.setPath('userData', process.env.KLOCKI_DANE);
const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';

/* ---------- pliki programu ---------- */
// Okno działa pod adresem klocki://app/ i widzi tylko folder renderer/. Pod file:// mogłoby przez fetch czytać cały dysk.
protocol.registerSchemesAsPrivileged([{ scheme: 'klocki', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const RENDERER = path.join(__dirname, 'renderer'), ADRES = 'klocki://app/index.html';
const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.klocki': 'application/json' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'";
// Wątek brył (Manifold) potrzebuje WebAssembly, a jego klej buduje funkcje dynamicznie; zgodę dostaje tylko wątek, nie okno.
const CSP_WATEK = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; connect-src 'self'";
async function podaj(req) {
  const brak = new Response('', { status: 404 });
  try {
    const u = new URL(req.url); if (u.host !== 'app' || req.method !== 'GET') return brak;
    const f = path.resolve(RENDERER, '.' + decodeURIComponent(u.pathname)), typ = TYPY[path.extname(f)];
    if (!typ || !f.startsWith(RENDERER + path.sep)) return brak;
    return new Response(await fsp.readFile(f), { headers: { 'Content-Type': typ, 'Cache-Control': 'no-store', 'Content-Security-Policy': path.basename(f) === 'bryly-watek.js' ? CSP_WATEK : CSP } });
  } catch (e) { return brak; }
}

/* ---------- ustawienia ---------- */
const settingsFile = () => path.join(app.getPath('userData'), 'ustawienia.json');
let settings = { bounds: null, maximized: false, ostatnie: [] };
function loadSettings() { try { Object.assign(settings, JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))); } catch (e) {} }
let settingsT = 0;
function saveSettings(now) {
  clearTimeout(settingsT);
  if (!now) { settingsT = setTimeout(() => saveSettings(true), 400); return; }
  try { const f = settingsFile(); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(settings, null, 1)); fs.renameSync(f + '.tmp', f); } catch (e) {}
}

/* ---------- okno ---------- */
ipcMain.on('chrome-colors', (e, bg, fg) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (isWin && w) try { w.setTitleBarOverlay({ color: bg, symbolColor: fg, height: 56 }); } catch (err) {}
});

/* ---------- pliki ---------- */
// Okno może czytać i zapisywać tylko pliki wybrane przez użytkownika: w okienku systemowym, dwuklikiem, upuszczone
// na okno albo z listy ostatnich. Zapisywać można tylko modele .klocki.
const EXT = '.klocki', MAX = 64 * 1048576, NASZ = /\.klocki$/i;
const dozwolone = new Set();
const klucz = f => path.resolve(String(f));
const zaDuzy = text => { if (Buffer.byteLength(String(text)) > MAX) throw new Error('za duży model'); };
const odcisk = text => crypto.createHash('sha256').update(text).digest('hex');   // po nim poznajemy, że plik zmienił się poza programem
const plik = f => ({ path: f, name: path.basename(f) });
const oknoZ = e => BrowserWindow.fromWebContents(e.sender);
function sprawdz(f) { const k = klucz(f); if (!dozwolone.has(k)) throw new Error('plik spoza wybranych'); return k; }
let tmpN = 0;
// zapis odporny na awarie (z Kajetu): plik tymczasowy obok, fsync, podmiana; na Windows kilka prób
async function writeAtomic(file, data) {
  const tmp = file + '.' + process.pid + '.' + (++tmpN) + '.tmp';
  try {
    const fh = await fsp.open(tmp, 'w');
    try { await fh.writeFile(data); await fh.sync(); } finally { await fh.close(); }
    for (const ms of [0, 50, 100, 200, 400, 800]) {
      if (ms) await new Promise(r => setTimeout(r, ms));
      try { await fsp.rename(tmp, file); return; } catch (err) { if (!/^(EPERM|EBUSY|EACCES)$/.test(err.code) || ms === 800) throw err; }
    }
  } catch (err) { await fsp.unlink(tmp).catch(() => {}); throw err; }
}
async function czytaj(f) {
  const k = sprawdz(f), st = await fsp.stat(k);
  if (!st.isFile() || st.size > MAX || !NASZ.test(k)) throw new Error('zły plik');
  const text = await fsp.readFile(k, 'utf8');
  return { ...plik(k), text, odcisk: odcisk(text) };
}
const filtry = () => [{ name: 'Klocki', extensions: ['klocki'] }];
const folder = () => (settings.ostatnie[0] ? path.dirname(settings.ostatnie[0].path) : app.getPath('documents'));
// null = anulowano; { error } = nie da się przeczytać
ipcMain.handle('file-open', async e => {
  const r = await dialog.showOpenDialog(oknoZ(e), { defaultPath: folder(), properties: ['openFile'], filters: filtry() });
  if (r.canceled || !r.filePaths[0]) return null;
  dozwolone.add(klucz(r.filePaths[0]));
  try { return await czytaj(r.filePaths[0]); } catch (err) { return { error: err.message }; }
});
ipcMain.handle('file-read', async (e, f) => { try { return await czytaj(f); } catch (err) { return { error: err.message, missing: err.code === 'ENOENT' }; } });
// znany: odcisk treści, którą okno ostatnio czytało albo zapisało; inna treść na dysku = pytanie (null = anulowano)
ipcMain.handle('file-save', async (e, f, text, znany) => {
  try {
    const k = sprawdz(f); let jest = null;
    if (!NASZ.test(k)) throw new Error('tylko modele');
    zaDuzy(text);
    try { jest = odcisk(await fsp.readFile(k, 'utf8')); } catch (err) { if (err.code !== 'ENOENT') throw err; }
    if (jest && jest !== znany && jest !== odcisk(String(text))) {
      const r = await dialog.showMessageBox(oknoZ(e), { type: 'warning', message: _t('Ten plik zmienił się poza Klockami. Zastąpić go?'), detail: path.basename(k), buttons: [_t('Zastąp'), _t('Anuluj')], defaultId: 1, cancelId: 1, noLink: true });
      if (r.response !== 0) return null;
    }
    await writeAtomic(k, String(text)); return { ...plik(k), odcisk: odcisk(String(text)) };
  } catch (err) { return { error: err.message }; }
});
ipcMain.handle('file-save-as', async (e, name, text) => {
  const r = await dialog.showSaveDialog(oknoZ(e), { defaultPath: path.join(folder(), nazwaPliku(name) + EXT), filters: filtry() });
  if (r.canceled || !r.filePath) return null;
  const f = klucz(r.filePath);
  try {
    zaDuzy(text);
    // okienko systemowe pyta o zastąpienie tylko dla nazwy, którą samo zwróciło; po dopisaniu rozszerzenia pytamy my
    const g = NASZ.test(f) ? f : f + EXT;
    if (g !== f && fs.existsSync(g) && !(await zastap(e, [path.basename(g)]))) return null;
    await writeAtomic(g, String(text)); dozwolone.add(g); return { ...plik(g), odcisk: odcisk(String(text)) };
  } catch (err) { return { error: err.message }; }
});
// plik otwarty teraz: trafia na początek listy ostatnich
ipcMain.handle('file-current', (e, f) => {
  const k = f ? sprawdz(f) : null, w = oknoZ(e);
  if (k) { settings.ostatnie = [{ ...plik(k), kiedy: Date.now() }, ...settings.ostatnie.filter(x => x.path !== k)].slice(0, 10); saveSettings(); }
  if (isMac && w) w.setRepresentedFilename(k || '');
});
ipcMain.handle('recents', () => settings.ostatnie.filter(x => fs.existsSync(x.path)));
ipcMain.handle('file-dropped', (e, f) => { if (typeof f !== 'string' || !NASZ.test(f) || !path.isAbsolute(f)) return null; dozwolone.add(klucz(f)); return klucz(f); });
ipcMain.handle('ask-save', async (e, name) => {
  const r = await dialog.showMessageBox(oknoZ(e), { type: 'question', message: _t('Zapisać zmiany?'), detail: String(name || '').slice(0, 200),
    buttons: [_t('Zapisz'), _t('Nie zapisuj'), _t('Anuluj')], defaultId: 0, cancelId: 2, noLink: true });
  return ['save', 'discard', 'cancel'][r.response] || 'cancel';
});
async function zastap(e, names) {
  const r = await dialog.showMessageBox(oknoZ(e), { type: 'warning', message: _t('Zastąpić istniejące pliki?'), detail: names.join('\n'),
    buttons: [_t('Zastąp'), _t('Anuluj')], defaultId: 1, cancelId: 1, noLink: true });
  return r.response === 0;
}
function nazwaPliku(n) {
  let s = String(n || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').replace(/[. ]+$/, '').slice(0, 100);
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s)) s += '_';
  return s || 'Klocki';
}
ipcMain.handle('export-3mf', async (e, name, data) => {
  const r = await dialog.showSaveDialog(oknoZ(e), { defaultPath: path.join(folder(), nazwaPliku(name) + '.3mf'), filters: [{ name: '3MF', extensions: ['3mf'] }] });
  if (r.canceled || !r.filePath) return null;
  try {
    const f = r.filePath.toLowerCase().endsWith('.3mf') ? r.filePath : r.filePath + '.3mf';
    if (f !== r.filePath && fs.existsSync(f) && !(await zastap(e, [path.basename(f)]))) return null;
    await writeAtomic(f, Buffer.from(data)); return plik(f);
  } catch (err) { return { error: err.message }; }
});
// kilka plików (STL każdej części albo 3MF każdej płyty) do wskazanego folderu
ipcMain.handle('export-files', async (e, files) => {
  const r = await dialog.showOpenDialog(oknoZ(e), { defaultPath: folder(), properties: ['openDirectory', 'createDirectory'], buttonLabel: _t('Zapisz tutaj') });
  if (r.canceled || !r.filePaths[0]) return null;
  try {
    const uzyte = new Set(), list = (Array.isArray(files) ? files : []).slice(0, 500).map(x => {   // każdy plik ma własną nazwę
      const ext = x.ext === '3mf' ? '.3mf' : '.stl'; let n = nazwaPliku(x.name), k = 2; const b = n; while (uzyte.has((n + ext).toLowerCase())) n = b + ' ' + k++;
      uzyte.add((n + ext).toLowerCase()); return { f: path.join(r.filePaths[0], n + ext), data: x.data };
    });
    const sa = list.filter(x => fs.existsSync(x.f)).map(x => path.basename(x.f));
    if (sa.length && !(await zastap(e, sa))) return null;
    for (const x of list) await writeAtomic(x.f, Buffer.from(x.data));
    return { ...plik(r.filePaths[0]), count: list.length };
  } catch (err) { return { error: err.message }; }
});
// plik otwarty dwuklikiem: czeka, aż okno będzie gotowe
let czeka = null, gotowe = false;
function otworzZSystemu(f) {
  if (!f || !NASZ.test(String(f))) return;
  dozwolone.add(klucz(f));
  const w = BrowserWindow.getAllWindows()[0];
  if (gotowe && w) { if (w.isMinimized()) w.restore(); w.focus(); w.webContents.send('open-path', klucz(f)); }
  else { czeka = klucz(f); if (!w && app.isReady()) createWindow(); }
}
const zArgumentow = (argv, cwd) => { const a = argv.slice(1).find(x => !x.startsWith('-') && NASZ.test(x)); return a && path.resolve(cwd || process.cwd(), a); };
// okno pyta przy starcie: plik z dwukliku i ostatnio otwarty (który wolno mu przeczytać ponownie)
ipcMain.handle('ready', () => { gotowe = true; const f = czeka; czeka = null; return { open: f }; });
ipcMain.handle('allow-recent', (e, f) => { if (typeof f === 'string' && settings.ostatnie.some(x => x.path === f)) { dozwolone.add(klucz(f)); return true; } return false; });
app.on('open-file', (e, f) => { e.preventDefault(); otworzZSystemu(f); });

/* ---------- Claude: części i modele z opisu ---------- */
// Klucz API wpisuje użytkownik. Leży zaszyfrowany przez system (pęk kluczy / DPAPI) w danych programu i nigdy nie wraca
// do okna: okno zna tylko odpowiedź „jest / nie ma”. Zapytania wysyła proces główny oficjalną biblioteką Anthropic.
const kluczPlik = () => path.join(app.getPath('userData'), 'klucz-claude.bin');
let Anthropic = null, klient = null;
function kluczCzytaj() { try { return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(fs.readFileSync(kluczPlik())) : null; } catch (e) { return null; } }
ipcMain.handle('claude-status', () => ({ dostepny: true, klucz: fs.existsSync(kluczPlik()), szyfrowanie: safeStorage.isEncryptionAvailable() }));
ipcMain.handle('claude-key-set', async (e, k) => {
  if (typeof k !== 'string' || k.length < 20 || k.length > 400 || /\s/.test(k)) return { error: 'format' };
  if (!safeStorage.isEncryptionAvailable()) return { error: 'szyfrowanie' };
  try { await writeAtomic(kluczPlik(), safeStorage.encryptString(k)); klient = null; return { ok: true }; } catch (err) { return { error: 'zapis' }; }
});
ipcMain.handle('claude-key-clear', async () => { klient = null; try { await fsp.unlink(kluczPlik()); } catch (e) {} return { ok: true }; });
ipcMain.handle('claude-ask', async (e, system, messages) => {
  const key = kluczCzytaj(); if (!key) return { error: 'klucz' };
  const napis = v => typeof v === 'string' && v.length > 0 && v.length < 300000;
  if (!napis(system) || !Array.isArray(messages) || !messages.length || messages.length > 12 || messages.some(m => !m || !['user', 'assistant'].includes(m.role) || !napis(m.content))) return { error: 'zapytanie' };
  try {
    if (!Anthropic) Anthropic = require('@anthropic-ai/sdk');
    if (!klient) klient = new Anthropic({ apiKey: key, timeout: 5 * 60 * 1000, maxRetries: 2 });
    const r = await klient.beta.messages.create({
      model: 'claude-opus-5-5', max_tokens: 16000, output_config: { effort: 'high' },
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',   // przy odmowie z powodu zabezpieczeń odpowiada model zapasowy
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],   // opis formatu jest stały: kolejne próby czytają go z pamięci podręcznej
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    });
    if (r.stop_reason === 'refusal') return { error: 'odmowa' };
    if (r.stop_reason === 'max_tokens') return { error: 'dlugie' };
    return { text: r.content.filter(b => b.type === 'text').map(b => b.text).join(''), zuzycie: { wejscie: r.usage.input_tokens, wyjscie: r.usage.output_tokens, zPamieci: r.usage.cache_read_input_tokens || 0 } };
  } catch (err) {
    if (!Anthropic) return { error: 'api' };
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return { error: 'klucz' };
    if (err instanceof Anthropic.RateLimitError) return { error: 'limit' };
    if (err instanceof Anthropic.BadRequestError) return { error: 'zapytanie', detail: String(err.message).slice(0, 300) };
    if (err instanceof Anthropic.APIConnectionError) return { error: 'siec' };
    if (err instanceof Anthropic.APIError) return { error: 'api', detail: String(err.status || '') };
    return { error: 'api' };
  }
});
// własne części (przepisy od Claude'a): zwykłe pliki JSON w danych programu, sprawdzane w oknie tak samo jak wbudowane
const czesciDir = () => path.join(app.getPath('userData'), 'czesci'), ID_CZESCI = /^[a-z][a-z0-9-]{1,40}$/;
ipcMain.handle('parts-list', async () => {
  const out = [];
  try { for (const n of (await fsp.readdir(czesciDir())).filter(x => x.endsWith('.json')).slice(0, 200)) try { const f = path.join(czesciDir(), n); if ((await fsp.stat(f)).size < 300000) out.push(JSON.parse(await fsp.readFile(f, 'utf8'))); } catch (e) {} } catch (e) {}
  return out;
});
ipcMain.handle('part-save', async (e, c) => {
  try {
    if (!c || !ID_CZESCI.test(c.id)) throw new Error('id'); const t = JSON.stringify(c, null, 1); if (t.length > 300000) throw new Error('rozmiar');
    await fsp.mkdir(czesciDir(), { recursive: true }); await writeAtomic(path.join(czesciDir(), c.id + '.json'), t); return { ok: true };
  } catch (err) { return { error: err.message }; }
});
ipcMain.handle('part-delete', async (e, id) => { if (!ID_CZESCI.test(String(id))) return { error: 'id' }; try { await fsp.unlink(path.join(czesciDir(), id + '.json')); } catch (err) {} return { ok: true }; });

/* ---------- aktualizacje (z Kajetu przez Majstra) ---------- */
const REPO = 'michallenczewski/klocki';
let upd = { state: 'idle' };
const verNum = v => String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const tellAll = (ch, v) => { for (const w of BrowserWindow.getAllWindows()) w.webContents.send(ch, v); };
const updBusy = () => upd && /^(downloading|ready|opened)$/.test(upd.state);
async function updCheck() {
  if (updBusy()) { tellAll('update-status', upd); return upd; }
  try {
    const r = await net.fetch('https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { 'User-Agent': 'Klocki' } });
    if (r.status === 404) { if (!updBusy()) upd = { state: 'none' }; upd.current = app.getVersion(); tellAll('update-status', upd); return upd; }   // nie ma jeszcze żadnego wydania
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const j = await r.json(), v = String(j.tag_name || '').replace(/^v/, '');
    const want = isWin ? /-win-x64\.exe$/ : isMac ? new RegExp('-mac-' + process.arch + '\\.dmg$') : null;
    const a = want && (j.assets || []).find(x => want.test(x.name));
    if (updBusy()) return upd;
    upd = a && newer(v, app.getVersion()) ? { state: 'available', version: v, url: a.browser_download_url, name: a.name.replace(/[^a-z0-9._-]/gi, ''), size: a.size, sha256: /^sha256:[0-9a-f]{64}$/i.test(a.digest || '') ? a.digest.slice(7).toLowerCase() : null } : { state: 'none', version: v };
  } catch (err) { if (updBusy()) return upd; upd = { state: 'error', error: 'network', detail: err.message }; }
  upd.current = app.getVersion(); tellAll('update-status', upd); return upd;
}
const codeErr = (code, detail) => Object.assign(new Error(detail || code), { klockiCode: code });
async function updInstall() {
  if (upd.state === 'opened' && upd.file) { shell.openPath(upd.file); return true; }
  if (upd.state !== 'available') return false;
  const u = upd;
  const file = path.join(isMac ? app.getPath('downloads') : app.getPath('temp'), u.name);
  u.state = 'downloading'; u.got = 0; delete u.error; tellAll('update-status', u);
  const ac = new AbortController(); let lastByte = Date.now(), diskErr = false;
  const stall = setInterval(() => { if (Date.now() - lastByte > 30000) ac.abort(); }, 5000);
  try {
    let r; try { r = await net.fetch(u.url, { headers: { 'User-Agent': 'Klocki' }, signal: ac.signal }); } catch (err) { throw codeErr('network', err.message); }
    if (!r.ok || !r.body) throw codeErr('network', 'HTTP ' + r.status);
    const hash = crypto.createHash('sha256'); let last = 0;
    const src = Readable.fromWeb(r.body);
    src.on('data', c => { lastByte = Date.now(); hash.update(c); u.got += c.length; if (Date.now() - last > 400) { last = Date.now(); tellAll('update-status', u); } });
    const out = fs.createWriteStream(file + '.part'); out.on('error', () => { diskErr = true; });
    try { await pipeline(src, out); } catch (err) { throw codeErr(diskErr ? 'disk' : 'network', err.message); }
    if (u.size && u.got !== u.size) throw codeErr('incomplete');
    if (u.sha256 && hash.digest('hex') !== u.sha256) throw codeErr('checksum');
    await fsp.rename(file + '.part', file);
  } catch (err) {
    fsp.unlink(file + '.part').catch(() => {}); u.state = 'available'; u.error = err.klockiCode || 'disk'; u.detail = err.message; tellAll('update-status', u); return false;
  } finally { clearInterval(stall); }
  if (isWin) {
    u.state = 'ready'; tellAll('update-status', u);
    spawn(file, ['/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref(); app.quit();
  } else if (isMac) { u.state = 'opened'; u.file = file; tellAll('update-status', u); shell.openPath(file); }
  return true;
}
ipcMain.handle('update-get', () => ({ ...upd, current: app.getVersion() }));
ipcMain.handle('update-check', () => updCheck());
ipcMain.handle('update-install', () => updInstall());

/* ---------- menu ---------- */
// Bez domyślnego menu Electrona. Napisy tłumaczy ten sam słownik co w oknie; język przysyła okno.
const dict = {};
try { new Function('window', fs.readFileSync(path.join(__dirname, 'renderer', 'lang', 'en.js'), 'utf8'))(dict); } catch (e) {}
let lang = 'pl';
const _t = s => (lang === 'en' && dict.KLOCKI_EN && dict.KLOCKI_EN[s]) || s;
ipcMain.on('lang', (e, l) => { const v = l === 'en' ? 'en' : 'pl'; if (v !== lang) { lang = v; setMenu(); } });
function setMenu() {
  if (!isMac) { Menu.setApplicationMenu(null); return; }
  const sep = { type: 'separator' }, r = (role, label) => ({ role, label });
  // skróty obsługuje okno (także na Windows, gdzie menu nie ma); menu tylko je pokazuje
  const cmd = (c, label, accelerator) => ({ label, accelerator, registerAccelerator: false, click: (i, win) => { const w = win || BrowserWindow.getAllWindows()[0]; if (w) w.webContents.send('menu-cmd', c); } });
  const t = [
    { label: 'Klocki', submenu: [r('about', _t('O programie Klocki')), sep, r('hide', _t('Ukryj Klocki')), r('hideOthers', _t('Ukryj pozostałe')), r('unhide', _t('Pokaż wszystkie')), sep, r('quit', _t('Zakończ Klocki'))] },
    { label: _t('Plik'), submenu: [cmd('new', _t('Nowy model'), 'Cmd+N'), cmd('open', _t('Otwórz…'), 'Cmd+O'), sep, cmd('save', _t('Zapisz'), 'Cmd+S'), cmd('save-as', _t('Zapisz jako…'), 'Shift+Cmd+S'), sep, cmd('export-3mf', _t('Zapisz 3MF…'), 'Cmd+E')] },
    { label: _t('Edycja'), submenu: [cmd('undo', _t('Cofnij'), 'Cmd+Z'), cmd('redo', _t('Ponów'), 'Shift+Cmd+Z'), sep, r('cut', _t('Wytnij')), r('copy', _t('Kopiuj')), r('paste', _t('Wklej')), r('selectAll', _t('Zaznacz wszystko'))] },
    { label: _t('Widok'), submenu: [r('togglefullscreen', _t('Pełny ekran'))] },
    { label: _t('Okno'), role: 'window', submenu: [r('minimize', _t('Minimalizuj')), r('zoom', _t('Powiększ')), r('close', _t('Zamknij')), sep, r('front', _t('Wszystkie okna na wierzch'))] },
  ];
  if (!app.isPackaged) t.push({ label: _t('Rozwój'), submenu: [r('reload', _t('Odśwież')), r('toggleDevTools', _t('Narzędzia programisty'))] });
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}
function boundsOnScreen(b) {
  if (!b || b.width == null) return {};
  const a = screen.getDisplayMatching(b).workArea;
  const ix = Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x), iy = Math.min(b.y + b.height, a.y + a.height) - Math.max(b.y, a.y);
  if (ix < 100 || iy < 50) return { width: Math.min(b.width, a.width), height: Math.min(b.height, a.height) };
  return b;
}

function createWindow() {
  const b = boundsOnScreen(settings.bounds), dark = nativeTheme.shouldUseDarkColors;
  const win = new BrowserWindow({
    width: b.width || 1280, height: b.height || 800, x: b.x, y: b.y,
    minWidth: 860, minHeight: 600,
    backgroundColor: dark ? '#111113' : '#f3f3f1',
    title: 'Klocki', show: false,
    ...(isWin && !app.isPackaged ? { icon: path.join(__dirname, 'build', 'icon-win.png') } : {}),
    ...(isMac ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 20 } }
      : { titleBarStyle: 'hidden', titleBarOverlay: { color: dark ? '#111113' : '#f3f3f1', symbolColor: dark ? '#8b8b93' : '#6c6c74', height: 56 } }),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: !process.env.KLOCKI_SPRAWDZIAN }   // sprawdzian liczy klatki także w zasłoniętym oknie
  });
  if (settings.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  const remember = () => { if (!win.isMaximized() && !win.isMinimized() && !win.isFullScreen()) settings.bounds = win.getBounds(); settings.maximized = win.isMaximized(); saveSettings(); };
  win.on('resize', remember); win.on('move', remember);
  win.on('close', () => { saveSettings(true); gotowe = false; });
  win.on('enter-full-screen', () => win.webContents.send('fullscreen', true));
  win.on('leave-full-screen', () => win.webContents.send('fullscreen', false));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('did-start-navigation', d => { if (d.isMainFrame && !d.isSameDocument) gotowe = false; });
  win.loadURL(ADRES);
  return win;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (e, argv, cwd) => { const f = zArgumentow(argv, cwd); if (f) { otworzZSystemu(f); return; } const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('klocki', podaj);
    loadSettings(); setMenu();
    if (!Array.isArray(settings.ostatnie)) settings.ostatnie = [];
    settings.ostatnie = settings.ostatnie.filter(x => x && typeof x.path === 'string' && NASZ.test(x.path));
    for (const x of settings.ostatnie) dozwolone.add(klucz(x.path));   // lista „Ostatnie” w menu pliku
    if (!isMac) { const f = zArgumentow(process.argv); if (f) { dozwolone.add(klucz(f)); czeka = klucz(f); } }
    if (isMac && !app.isPackaged) try { app.dock.setIcon(path.join(__dirname, 'build', 'icon.png')); } catch (e) {}
    createWindow();
    if (!process.env.KLOCKI_SPRAWDZIAN) { setTimeout(updCheck, 15000); setInterval(updCheck, 6 * 3600 * 1000); }
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => { if (!isMac) app.quit(); });
}

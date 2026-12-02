// Ikony programu z jednego źródła (wytyczne: ../rodzina/ikony/WYTYCZNE_IKONY.md).
// Źródłem jest projekt/logo/klocki.svg (kafel 160 × 160 od krawędzi do krawędzi, narożnik 22%).
// Skrypt robi build/icon-win.png (Windows: tło 0–1023, promień 225 px) i build/icon.png (macOS: tło 824 px od 100 do 923,
// promień 185 px), a na koniec mierzy zasięg tła w obu plikach (punkt 7 wytycznych) i zgłasza błąd, gdy się nie zgadza.
// Z Majstra (MIT), który wziął układ z Kajetu. Uruchomienie: npx electron scripts/ikony.js
const { app, BrowserWindow, nativeImage } = require('electron');
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const zrodlo = fs.readFileSync(path.join(R, 'projekt/logo/klocki.svg'), 'utf8');
const body = zrodlo.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>[\s\S]*?<\/title>/, '');
const BOK = 160;
function svg(mac) {
  // kafel źródła ma bok 160; na Macu bok 824 px i promień 185 px, na Windows cały kwadrat 1024 px i promień 225 px
  const s = (mac ? 824 : 1024) / BOK, rx = (mac ? 185 : 225) / s;
  const b = body.replace(/(<rect[^>]*?\brx=")[\d.]+(")/, '$1' + rx.toFixed(3) + '$2');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">' +
    '<g transform="translate(' + (mac ? 100 : 0) + ',' + (mac ? 100 : 0) + ') scale(' + s + ')">' + b + '</g></svg>';
}
function extent(img) {   // zasięg nieprzezroczystych pikseli w środkowym wierszu i kolumnie
  const { width: w, height: h } = img.getSize(), px = img.toBitmap(), a = (x, y) => px[(y * w + x) * 4 + 3] > 250;
  const run = f => { let lo = -1, hi = -1; for (let i = 0; i < w; i++) if (f(i)) { if (lo < 0) lo = i; hi = i; } return lo + '–' + hi; };
  return [run(i => a(i, h >> 1)), run(i => a(w >> 1, i))];
}
app.whenReady().then(async () => {
  let code = 0;
  try {
    const w = new BrowserWindow({ show: false });
    await w.loadURL('about:blank');
    for (const [out, mac, want] of [['build/icon-win.png', false, '0–1023'], ['build/icon.png', true, '100–923']]) {
      const url = await w.webContents.executeJavaScript(`(async () => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(${JSON.stringify(svg(mac))}); await i.decode();
        const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(i, 0, 0, 1024, 1024); return c.toDataURL('image/png'); })()`);
      const png = Buffer.from(url.split(',')[1], 'base64'), got = extent(nativeImage.createFromBuffer(png));
      fs.mkdirSync(path.join(R, 'build'), { recursive: true }); fs.writeFileSync(path.join(R, out), png);
      const ok = got.every(g => g === want); if (!ok) code = 1;
      console.log(`${out}: wiersz ${got[0]}, kolumna ${got[1]} — ${ok ? 'zgodnie z wytycznymi' : 'ŹLE, ma być ' + want}`);
    }
  } catch (err) { console.error(err); code = 1; }
  app.exit(code);
});

// Klocki — most między oknem a procesem głównym. Wersja przeglądarkowa ma ten sam zestaw w renderer/web-api.js.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  web: false,
  chromeColors: (bg, fg) => ipcRenderer.send('chrome-colors', bg, fg),
  lang: l => ipcRenderer.send('lang', l),   // język menu programu (Mac)
  onFullscreen: cb => ipcRenderer.on('fullscreen', (e, v) => cb(v)),
  // pliki (okno dostaje tylko to, co wybrał użytkownik)
  ready: () => ipcRenderer.invoke('ready'),
  allowRecent: f => ipcRenderer.invoke('allow-recent', f),
  fileOpen: () => ipcRenderer.invoke('file-open'),
  fileRead: f => ipcRenderer.invoke('file-read', f),
  fileSave: (f, text, znany) => ipcRenderer.invoke('file-save', f, text, znany),
  fileSaveAs: (name, text) => ipcRenderer.invoke('file-save-as', name, text),
  fileCurrent: f => ipcRenderer.invoke('file-current', f),
  recents: () => ipcRenderer.invoke('recents'),
  // ścieżkę zna tylko prawdziwy plik upuszczony przez użytkownika
  fileDropped: f => ipcRenderer.invoke('file-dropped', webUtils.getPathForFile(f)),
  askSave: name => ipcRenderer.invoke('ask-save', name),
  export3mf: (name, data) => ipcRenderer.invoke('export-3mf', name, data),
  exportFiles: files => ipcRenderer.invoke('export-files', files),
  // Claude: klucz zostaje w procesie głównym; okno wie tylko, czy jest
  claudeStatus: () => ipcRenderer.invoke('claude-status'),
  claudeKeySet: k => ipcRenderer.invoke('claude-key-set', k),
  claudeKeyClear: () => ipcRenderer.invoke('claude-key-clear'),
  claudeAsk: (system, messages) => ipcRenderer.invoke('claude-ask', system, messages),
  partsList: () => ipcRenderer.invoke('parts-list'),
  partSave: c => ipcRenderer.invoke('part-save', c),
  partDelete: id => ipcRenderer.invoke('part-delete', id),
  onOpenPath: cb => ipcRenderer.on('open-path', (e, f) => cb(f)),
  onMenuCmd: cb => ipcRenderer.on('menu-cmd', (e, c) => cb(c)),
  updateGet: () => ipcRenderer.invoke('update-get'),
  updateCheck: () => ipcRenderer.invoke('update-check'),
  updateInstall: () => ipcRenderer.invoke('update-install'),
  onUpdateStatus: cb => ipcRenderer.on('update-status', (e, s) => cb(s)),
});

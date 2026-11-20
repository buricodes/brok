const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mascot', {
  onPttToggle: (fn) => ipcRenderer.on('ptt-toggle', fn),
  onPttStart: (fn) => ipcRenderer.on('ptt-start', fn),
  onPttStop: (fn) => ipcRenderer.on('ptt-stop', fn),
  onDictateStart: (fn) => ipcRenderer.on('dictate-start', fn),
  onDictateStop: (fn) => ipcRenderer.on('dictate-stop', fn),
  onDictateToggle: (fn) => ipcRenderer.on('dictate-toggle', fn),
  insertText: (text) => ipcRenderer.send('insert-text', text),
  liveType: (back, text) => ipcRenderer.send('live-type', { back, text }),
  setInteractive: (yes) => ipcRenderer.send('interactive', yes),
  openApp: () => ipcRenderer.send('open-app'),
  quit: () => ipcRenderer.send('quit'),
});

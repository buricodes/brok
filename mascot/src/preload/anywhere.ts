import { contextBridge, ipcRenderer } from 'electron';
import { on } from './on.ts';

contextBridge.exposeInMainWorld('anywhere', {
  on: on('anywhere'),
  send: (what: unknown, data: unknown) => ipcRenderer.send('anywhere', { what, data }),
});

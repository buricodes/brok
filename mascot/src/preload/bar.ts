import { contextBridge, ipcRenderer } from 'electron';
import { on } from './on.ts';

const LONGEST = 4000;

contextBridge.exposeInMainWorld('bar', {
  send: (text: unknown) => ipcRenderer.send('bar-send', String(text).slice(0, LONGEST)),
  close: () => ipcRenderer.send('bar-close'),
  onOpen: on('bar-open'),
});

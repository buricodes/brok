import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { drawing } from './drawing.ts';
import { isTrue, on, onEvent, words } from './on.ts';

const LONGEST_LOG = 300;

const orEmpty = (sent: unknown) => sent || {};

const voice = {
  onTalk: onEvent('talk'),
  onDictateStart: on('dictate-start', orEmpty),
  onCommandStart: on('command-start', orEmpty),
  onDictateStop: onEvent('dictate-stop'),
  insertText: (text: unknown) => ipcRenderer.send('insert-text', text),
  replaceTyped: (from: unknown, to: unknown, target: unknown) =>
    ipcRenderer.invoke('replace-typed', { from, to, target }),
  polish: (text: unknown) => ipcRenderer.invoke('polish', text),
  command: (text: unknown) => ipcRenderer.invoke('command', text),
  liveType: (back: unknown, text: unknown) => ipcRenderer.send('live-type', { back, text }),
  setLanguage: (name: unknown) => ipcRenderer.send('dictation-language', name || ''),
};

const work = {
  setPointing: (isOn: unknown) => ipcRenderer.send('pointing', !!isOn),
  onTranslate: on('translate'),
  setTranslate: (isOn: unknown) => ipcRenderer.send('translate-set', !!isOn),
  glow: (isOn: unknown) => ipcRenderer.send('glow', !!isOn),
  cardState: (state: unknown) => ipcRenderer.send('card-state', state),
  drawMarks: (marks: unknown) => ipcRenderer.send('draw-marks', marks),
  openCall: () => ipcRenderer.invoke('open-call'),
  onPickHint: on('pick-hint'),
  onTopBar: on('top-bar'),
  topBar: (what: unknown, value: unknown) => ipcRenderer.send('top-bar-do', { what: String(what), value }),
};

contextBridge.exposeInMainWorld('mascot', {
  ...drawing,
  ...voice,
  ...work,
  log: (message: unknown) => ipcRenderer.send('log', String(message).slice(0, LONGEST_LOG)),
  setInteractive: (yes: unknown) => ipcRenderer.send('interactive', yes),
  openApp: (target: unknown) => ipcRenderer.send('open-app', target || null),
  onTour: on('tour', isTrue),
  onSounds: on('sounds', isTrue),
  onCue: on('cue', words),
  onTyped: (hear: (text: string, shown: string) => void) =>
    ipcRenderer.on('typed', (_event, text, shown) => hear(words(text), words(shown))),
  onReadOut: on('read-out', words),
  typeTo: () => ipcRenderer.send('open-bar'),
  onSendView: on('send-view'),
  dropped: (given: unknown) => ipcRenderer.send('dropped', given),
  pathOf: (file: File) => webUtils.getPathForFile(file),
  setPanel: (panel: unknown) => ipcRenderer.send('panel', panel),
  quit: () => ipcRenderer.send('quit'),
});

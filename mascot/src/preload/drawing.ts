import { ipcRenderer } from 'electron';
import { on, words } from './on.ts';

const LONGEST_CARD_WORDS = 3000;

export const drawing = {
  onTopOffset: on('top-offset'),
  onPointer: on('pointer'),
  onMarks: on('marks'),
  onMarksShift: on('marks-shift'),
  onSelection: on('selection'),
  onGlow: on('glow'),
  onCard: on('card'),
  copyText: (text: unknown) => ipcRenderer.send('card-copy', text),
  cardSend: (text: unknown) => ipcRenderer.send('card-send', words(text).slice(0, LONGEST_CARD_WORDS)),
  saveCard: (card: unknown) => ipcRenderer.invoke('card-save', card),
};

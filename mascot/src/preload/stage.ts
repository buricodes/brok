import { contextBridge, ipcRenderer } from 'electron';
import { drawing } from './drawing.ts';

contextBridge.exposeInMainWorld('mascot', {
  ...drawing,
  standalone: true,
  cardState: () => {},
  setInteractive: (yes: unknown) => ipcRenderer.send('stage-interactive', yes),
});

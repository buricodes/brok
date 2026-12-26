import './theme.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { openMacDoor } from './macDoor.ts';
import { startWindow } from './start.ts';
import { lookStore } from './state/look.ts';
import { attempt } from './state/note.ts';

const home = document.getElementById('root');
if (!home) throw new Error('The window has no place to draw in');

lookStore.start();
createRoot(home).render(<App />);
openMacDoor();
void attempt(() => startWindow(() => (window.brokReady = true)));

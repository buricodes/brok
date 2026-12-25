import { DRAWING_LOOK } from './drawingLook.ts';

interface Mermaid {
  initialize: (look: object) => void;
  render: (id: string, text: string) => Promise<{ svg: string }>;
}
declare global {
  interface Window {
    mermaid?: Mermaid;
  }
}

const ADDRESS = '/brok/mermaid.js';
export class DrawingPartMissing extends Error {}

let loading: Promise<Mermaid> | null = null;

function addScript() {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = ADDRESS;
    script.onload = () => resolve();
    script.onerror = () => reject(new DrawingPartMissing('The drawing part did not load'));
    document.head.append(script);
  });
}

async function load() {
  if (!window.mermaid) await addScript();
  if (!window.mermaid) throw new DrawingPartMissing('The drawing part did not load');
  window.mermaid.initialize(DRAWING_LOOK);
  return window.mermaid;
}

export function loadMermaid() {
  loading ??= load().catch((problem: unknown) => {
    loading = null;
    throw problem;
  });
  return loading;
}

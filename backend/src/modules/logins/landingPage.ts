export interface Landing {
  ok: boolean;
  title: string;
  text: string;
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const plain = (words: unknown) => String(words).replace(/[&<>"]/g, sign => ENTITIES[sign]!);

const LOOK = `
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #121212; color: #f5f5f5;
  font: 15px/22px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
main { text-align: center; padding: 24px; max-width: 420px; }
svg { display: block; margin: 0 auto 22px; overflow: visible; }
h1 { margin: 0; font-size: 24px; line-height: 30px; font-weight: 600; letter-spacing: -.02em; text-wrap: balance; }
p { margin: 8px 0 0; color: #a9a9ab; text-wrap: pretty; }
.ring { fill: none; stroke: #ff7fbf; stroke-width: 3; stroke-linecap: round; transform: rotate(-90deg); transform-origin: center; }
.mark { fill: none; stroke: #f5f5f5; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.failed .ring { stroke: #a0a0a4; }
@media (prefers-reduced-motion: no-preference) {
  .ring { stroke-dasharray: 1; animation: draw 700ms cubic-bezier(.2, 0, 0, 1) both; }
  .worked .ring { animation: draw 700ms cubic-bezier(.2, 0, 0, 1) both, green 300ms 600ms ease-out forwards; }
  .mark { stroke-dasharray: 1; animation: draw 320ms 560ms cubic-bezier(.23, 1, .32, 1) both; }
  h1, p { animation: up 360ms 380ms cubic-bezier(.23, 1, .32, 1) both; }
  p { animation-delay: 460ms; }
}
@keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes green { to { stroke: #2fd27a; } }
@keyframes up { from { opacity: 0; filter: blur(4px); transform: translateY(12px); } }
`;
const TICK = 'm25 39 9 9 18-20';
const DASH = 'M26 38h24';

const drawing = (isDone: boolean) =>
  `<svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">` +
  `<circle class="ring" pathLength="1" cx="38" cy="38" r="35"/>` +
  `<path class="mark" pathLength="1" d="${isDone ? TICK : DASH}"/></svg>`;

export function landingPage({ ok, title, text }: Landing) {
  const head =
    `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${plain(title)}</title><style>${LOOK}</style>`;
  const body = `${drawing(ok)}<h1>${plain(title)}</h1><p>${plain(text)}</p>`;
  return (
    `<!doctype html><html lang="en"><head>${head}</head>` +
    `<body><main class="${ok ? 'worked' : 'failed'}">${body}</main></body></html>`
  );
}

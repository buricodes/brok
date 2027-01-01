import { openTab } from './tab.mjs';

const REAL_BROK = 'http://127.0.0.1:8799';
const PAGE = new URL('../../mascot/dist/windows/notch.html', import.meta.url).href;

export const BOTS = [
  { id: 'brok', name: 'Brok', shape: 'pebble', color: 'magenta' },
  { id: 'nova', name: 'Nova', shape: 'cloud', color: 'violet' },
];
export const QUIET = { main: 'brok', bots: BOTS, working: [], ready: [], pending: [], plan: {}, unread: 0 };

const STAND_IN = `
  window.news = ${JSON.stringify(QUIET)};
  window.alerts = [];
  window.rows = [];
  window.asked = [];
  window.did = [];
  window.heard = {};
  window.lines = 0;
  const answers = {
    '/brok/mac/short': () => ({ ok: !!window.canBeShort }),
    '/brok/notch': () => news,
    '/brok/alerts': () => ({ alerts: alerts.splice(0), unread: news.unread }),
    '/brok/stt-token': () => ({ live: true, able: true }),
    '/brok/speak': () => null,
    '/rpc/BotService/ListTranscriptEntries': () => ({
      entries: rows.map(row => ({ body: btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(row)))) })),
    }),
  };
  window.fetch = async (address, { method, body } = {}) => {
    const { pathname } = new URL(address);
    if (method === 'POST') asked.push([pathname, JSON.parse(body)]);
    const answer = (answers[pathname] ?? (() => ({})))();
    return new Response(answer ? JSON.stringify(answer) : new Uint8Array(48000));
  };
  window.WebSocket = class {
    static OPEN = 1;
    readyState = 1;
    constructor(address) {
      if (address.includes('stt-live')) (window.hearing = this), window.lines++;
      setTimeout(() => this.onopen?.());
    }
    send(message) {
      if (String(message).includes('Finalize')) window.hear('', { ends: true });
    }
    close() {}
  };
  window.hear = (transcript, { ends = false, open = false } = {}) =>
    hearing.onmessage({ data: JSON.stringify({
      type: 'Results', is_final: !open, from_finalize: ends, channel: { alternatives: [{ transcript }] },
    }) });
  const getUserMedia = async () => {
    if (window.noMicrophone) throw new DOMException('No', 'NotAllowedError');
    return new AudioContext().createMediaStreamDestination().stream;
  };
  const mediaDevices = { getUserMedia, enumerateDevices: async () => [], addEventListener() {} };
  Object.defineProperty(navigator, 'mediaDevices', { value: mediaDevices });
  const replies = { polish: 'hello world, how are you', replaceTyped: true, pathOf: '/files/loaf.jpg' };
  window.mascot = new Proxy({}, { get: (_, name) => (...given) => {
    if (/^on[A-Z]/.test(name)) return void (window.heard[name] = given[0]);
    did.push([name, ...given]);
    return name === 'pathOf' ? replies[name] : Promise.resolve(replies[name] ?? null);
  } });
`;

export async function openNotch(chromePort, brok = REAL_BROK) {
  const tab = await openTab(chromePort, { before: STAND_IN, redirect: { from: REAL_BROK, to: brok } });
  await tab.send('Emulation.setDeviceMetricsOverride', {
    width: 1000,
    height: 600,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await tab.open(PAGE);
  await tab.until(`!!window.heard?.onTalk && !!document.querySelector('#content .face :is(svg, canvas)')`);
  await tab.send('Runtime.evaluate', { expression: '1', userGesture: true });
  const mouse = (type, x, y, more = {}) =>
    tab.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...more });
  const sees = view => tab.until(`document.body.dataset.view === '${view}'`);
  return {
    ...tab,
    sees,
    text: () => tab.read(`content.innerText`),
    take: news => tab.read(`(window.news = { ...news, ...${JSON.stringify(news)} }) && 1`),
    say: (signal, ...given) => tab.read(`heard.${signal}(...${JSON.stringify(given)}); 1`),
    did: name => tab.read(`did.filter(([what]) => what === '${name}').map(([, ...given]) => given)`),
    asked: address => tab.read(`asked.filter(([to]) => to === '${address}').map(([, body]) => body)`),
    async point(isOver) {
      await mouse('mouseMoved', isOver ? 500 : 100, isOver ? 8 : 590, { button: 'none' });
      await mouse('mouseMoved', isOver ? 501 : 101, isOver ? 8 : 590, { button: 'none' });
    },
    async press(words) {
      const button = `[...content.querySelectorAll('button')].find(({ innerText }) => innerText.includes('${words}'))`;
      await tab.until(`!!${button}`);
      await tab.read(`${button}.click()`);
    },
  };
}

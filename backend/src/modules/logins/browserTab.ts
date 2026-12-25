import { openSocket, type BrowserPage } from '../computers/index.ts';
import { PREPARE_PAGE } from './inSignInPage.ts';

interface Waiting {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}
interface Frame {
  id: string;
  url: string;
}
interface Evaluated<Value> {
  result: { value: Awaited<Value> };
  exceptionDetails?: object;
}

const OPEN_MS = 8000;
const ANSWER_MS = 10_000;
const NO_ANSWER = 'The Bot’s browser did not answer.';

const opened = (socket: WebSocket) =>
  new Promise<void>((resolve, reject) => {
    const refuse = () => {
      clearTimeout(timer);
      reject(new Error(NO_ANSWER));
    };
    const timer = setTimeout(refuse, OPEN_MS);
    socket.onopen = () => {
      clearTimeout(timer);
      resolve();
    };
    socket.onerror = refuse;
  });

export class Tab {
  declare ws: WebSocket;
  declare page: BrowserPage;
  declare lastId: number;
  declare waiting: Map<number, Waiting>;
  declare onEvent?: (method: string, params: never) => void;

  constructor(ws: WebSocket, page: BrowserPage) {
    this.ws = ws;
    this.page = page;
    this.lastId = 0;
    this.waiting = new Map();
  }

  static async open(port: number, page: BrowserPage, { isBrowser = false } = {}) {
    const address = String(page.webSocketDebuggerUrl).replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${port}`);
    const ws = openSocket(address, port);
    const tab = new Tab(ws, page);
    await opened(ws);
    ws.onmessage = ({ data }) => tab.receive(data);
    ws.onclose = () => tab.giveUp();
    if (!isBrowser) await tab.send('Page.enable');
    return tab;
  }

  receive(data: string) {
    const { id, method, params, error, result } = JSON.parse(data);
    if (method) {
      this.onEvent?.(method, params as never);
      return;
    }
    const waiting = this.waiting.get(id);
    if (!waiting) return;
    this.waiting.delete(id);
    if (error) waiting.reject(new Error(error.message));
    else waiting.resolve(result);
  }

  giveUp() {
    for (const { reject } of this.waiting.values()) reject(new Error('The Bot’s browser was closed.'));
    this.waiting.clear();
  }

  send<Answer = unknown>(method: string, params: object = {}): Promise<Answer> {
    const id = ++this.lastId;
    return new Promise<Answer>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(new Error(NO_ANSWER));
      }, ANSWER_MS);
      this.waiting.set(id, {
        resolve: value => {
          clearTimeout(timer);
          resolve(value as Answer);
        },
        reject: error => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async frame() {
    const { frameTree } = await this.send<{ frameTree: { frame: Frame } }>('Page.getFrameTree');
    return frameTree.frame;
  }

  async run<Given extends unknown[], Value>(
    work: (...given: Given) => Value,
    ...given: Given
  ): Promise<{ url: string; value: Awaited<Value> }> {
    const frame = await this.frame();
    const { executionContextId } = await this.send<{ executionContextId: number }>(
      'Page.createIsolatedWorld',
      { frameId: frame.id, worldName: 'brok' },
    );
    const words = given.map(value => JSON.stringify(value)).join(',');
    const { result, exceptionDetails } = await this.send<Evaluated<Value>>('Runtime.evaluate', {
      contextId: executionContextId,
      returnByValue: true,
      awaitPromise: true,
      expression: `${PREPARE_PAGE};(${work})(${words})`,
    });
    if (exceptionDetails) throw new Error('The page changed while Brok was reading it.');
    return { url: frame.url, value: result.value };
  }

  async key(name: string, code: number) {
    const key = { key: name, code: name, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
    const text = name === 'Enter' ? '\r' : undefined;
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, text });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
  }

  close() {
    this.ws.close();
  }
}

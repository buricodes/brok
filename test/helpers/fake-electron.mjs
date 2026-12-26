import { EventEmitter } from 'node:events';

export const DISPLAYS = [
  {
    id: 1,
    internal: true,
    bounds: { x: 0, y: 0, width: 1512, height: 982 },
    workArea: { x: 0, y: 37, width: 1512, height: 945 },
    size: { width: 1512, height: 982 },
    scaleFactor: 2,
  },
  {
    id: 2,
    internal: false,
    bounds: { x: 1512, y: -100, width: 1920, height: 1080 },
    workArea: { x: 1512, y: -75, width: 1920, height: 1055 },
    size: { width: 1920, height: 1080 },
    scaleFactor: 1,
  },
];
const LOADS_IN_MS = 50;

export const picture = (width, height) => ({
  isEmpty: () => false,
  addRepresentation() {},
  getSize: () => ({ width, height }),
  resize: size => picture(size.width ?? width, size.height ?? height),
  crop: area => picture(area.width, area.height),
  toJPEG: quality => Buffer.from(`jpeg ${quality} ${width}x${height}`),
  toPNG: () => Buffer.from(`png ${width}x${height}`),
  toBitmap: () => Buffer.alloc(width * height * 4, 40),
  toDataURL: () => `data:${width}x${height}`,
});

function windowClass(mac) {
  const windows = [];
  class BrowserWindow extends EventEmitter {
    static all = windows;
    static fromWebContents = contents => windows.find(window => window.webContents === contents) ?? null;
    constructor({ x = 0, y = 0, width, height, ...options }) {
      super();
      this.id = windows.push(this);
      this.isShown = options.show !== false;
      this.bounds = { x, y, width, height };
      this.webContents = this.#contents();
      mac.note('new window', this.id, { ...this.bounds, ...options });
    }
    #contents() {
      const did =
        name =>
        (...given) =>
          mac.note(name, this.id, ...given);
      return Object.assign(new EventEmitter(), {
        mainFrame: { url: `frame ${this.id}` },
        send: did('send'),
        focus: did('focus page'),
        setAudioMuted: did('mute'),
        setFrameRate: did('frame rate'),
        getURL: () => this.url ?? '',
        isLoading: () => !!this.isLoading,
        setWindowOpenHandler: handler => (this.openHandler = handler),
        capturePage: async area => picture(area?.width ?? 10, area?.height ?? 10),
        printToPDF: async () => Buffer.from('pdf'),
        executeJavaScript: async code => (did('script')(code), mac.script(code)),
        executeJavaScriptInIsolatedWorld: async (_world, [{ code }]) => mac.script(code),
      });
    }
    #load(name, url) {
      mac.note(name, this.id, url);
      Object.assign(this, { url, isLoading: true });
      setTimeout(() => {
        if (this.isGone) return;
        this.isLoading = false;
        this.emit('ready-to-show');
        this.webContents.emit('did-finish-load');
        this.webContents.emit('did-navigate', {}, url, 200, 'OK');
        this.webContents.emit('did-stop-loading');
      }, LOADS_IN_MS);
      return Promise.resolve();
    }
    loadFile = file => this.#load('load file', file);
    loadURL = url => this.#load('load', url);
    #show(name, isShown) {
      this.isShown = isShown;
      mac.note(name, this.id);
    }
    show = () => this.#show('show', true);
    showInactive = () => this.#show('show behind', true);
    hide = () => this.#show('hide', false);
    focus = () => mac.note('focus', this.id);
    destroy() {
      this.isGone = true;
      this.emit('closed');
    }
    close = () => this.destroy();
    restore() {}
    setContentSize() {}
    isDestroyed = () => !!this.isGone;
    isVisible = () => this.isShown;
    isMinimized = () => false;
    getBounds = () => ({ ...this.bounds });
    setBounds(bounds) {
      Object.assign(this.bounds, bounds);
      mac.note('bounds', this.id, bounds);
    }
    setAlwaysOnTop = (...given) => mac.note('on top', this.id, ...given);
    setVisibleOnAllWorkspaces = (...given) => mac.note('all spaces', this.id, ...given);
    setIgnoreMouseEvents = (...given) => mac.note('ignore mouse', this.id, ...given);
  }
  return BrowserWindow;
}

const createSession = () =>
  Object.assign(new EventEmitter(), {
    webRequest: { onBeforeSendHeaders() {}, onBeforeRequest() {} },
    cookies: { flushStore: async () => {} },
    getUserAgent: () => 'Browser Brok/1 Electron/43',
    setUserAgent() {},
    flushStorageData() {},
    resolveHost: async () => ({ endpoints: [{ address: '93.184.216.34' }] }),
    setPermissionRequestHandler(handler) {
      this.permission = handler;
    },
    setPermissionCheckHandler() {},
    setDisplayMediaRequestHandler(handler) {
      this.callSound = handler;
    },
  });

function createApp(mac, folder) {
  return Object.assign(new EventEmitter(), {
    isPackaged: false,
    dock: { show: () => mac.note('dock', true), hide: () => mac.note('dock', false), isVisible: () => true },
    setName() {},
    requestSingleInstanceLock: () => true,
    getPath: () => folder,
    getFileIcon: async () => picture(32, 32),
    whenReady: () => mac.ready,
    focus() {},
    quit: () => mac.note('quit'),
  });
}

function createScreen(mac) {
  const holds = ({ bounds }, { x }) => x >= bounds.x && x < bounds.x + bounds.width;
  const displayAt = place => DISPLAYS.find(display => holds(display, place)) ?? DISPLAYS[0];
  return Object.assign(new EventEmitter(), {
    getAllDisplays: () => DISPLAYS,
    getPrimaryDisplay: () => DISPLAYS[0],
    getDisplayNearestPoint: displayAt,
    getDisplayMatching: displayAt,
    getCursorScreenPoint: () => ({ ...mac.mouse }),
  });
}

const createClipboard = mac => ({
  availableFormats: () => [],
  readText: () => mac.clipboard,
  readHTML: () => '',
  readRTF: () => '',
  readImage: () => ({ isEmpty: () => true }),
  readBuffer: () => Buffer.alloc(0),
  writeBuffer() {},
  writeText: text => (mac.clipboard = text),
  write: ({ text = '' }) => (mac.clipboard = text),
  clear: () => (mac.clipboard = ''),
});

export function fakeElectron(mac, folder) {
  const { note } = mac;
  const listen = into => (channel, run) => into.set(channel, run);
  const defaultSession = createSession();
  return {
    app: createApp(mac, folder),
    BrowserWindow: windowClass(mac),
    clipboard: createClipboard(mac),
    screen: createScreen(mac),
    session: { defaultSession, fromPartition: createSession },
    ipcMain: { on: listen(mac.channels), handle: listen(mac.questions) },
    globalShortcut: {
      register: (keys, run) => !!mac.shortcuts.set(keys, run),
      unregisterAll: () => mac.shortcuts.clear(),
    },
    Menu: { buildFromTemplate: items => items },
    Notification: class extends EventEmitter {
      constructor(words) {
        super();
        this.show = () => (note('notice', words), mac.notices?.push(this));
      }
    },
    Tray: class extends EventEmitter {
      setToolTip() {}
      setContextMenu = items => (mac.menu = items);
    },
    nativeImage: { createFromPath: () => picture(512, 512), createEmpty: () => picture(18, 18) },
    nativeTheme: {},
    powerMonitor: Object.assign(new EventEmitter(), {
      getSystemIdleTime: () => 3,
      isOnBatteryPower: () => !!mac.isOnBattery,
    }),
    powerSaveBlocker: { start: kind => (note('stay awake', kind), 7), stop: id => note('may sleep', id) },
    systemPreferences: {
      isTrustedAccessibilityClient: () => mac.isTrusted,
      getMediaAccessStatus: kind => mac.media[kind],
      askForMediaAccess: async kind => note('ask for', kind),
    },
    desktopCapturer: {
      getSources: async ({ thumbnailSize: { width, height } }) =>
        DISPLAYS.map(({ id }) => ({
          id: `screen:${id}`,
          display_id: String(id),
          thumbnail: picture(width, height),
        })),
    },
    dialog: { showOpenDialog: async () => ({ filePaths: ['/picked'] }) },
    shell: {
      openExternal: async url => note('open outside', url),
      openPath: async file => note('open', file),
      showItemInFolder: file => note('reveal', file),
    },
  };
}

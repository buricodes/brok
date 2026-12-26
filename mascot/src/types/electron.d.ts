declare module 'electron' {
  export interface Point {
    x: number;
    y: number;
  }
  export interface Size {
    width: number;
    height: number;
  }
  export interface Rectangle extends Point, Size {}

  export interface Display {
    id: number;
    bounds: Rectangle;
    workArea: Rectangle;
    size: Size;
    scaleFactor: number;
    internal: boolean;
  }

  export interface NativeImage {
    isEmpty(): boolean;
    getSize(): Size;
    resize(size: Partial<Size> & { quality?: 'good' | 'better' | 'best' }): NativeImage;
    addRepresentation(size: { scaleFactor: number; buffer: Buffer }): void;
    crop(area: Rectangle): NativeImage;
    toJPEG(quality: number): Buffer;
    toPNG(): Buffer;
    toBitmap(): Buffer;
    toDataURL(): string;
  }

  interface PreventableEvent {
    preventDefault(): void;
  }
  interface IpcMainEvent {
    sender: WebContents;
  }
  interface WindowOpenAnswer {
    action: 'allow' | 'deny';
    overrideBrowserWindowOptions?: BrowserWindowOptions;
  }
  interface PrintOptions {
    printBackground?: boolean;
    preferCSSPageSize?: boolean;
    margins?: { top: number; bottom: number; left: number; right: number };
  }
  type LoadListener = (event: unknown, ...details: never[]) => void;

  export interface WebContents {
    mainFrame: WebFrameMain;
    send(channel: string, ...given: unknown[]): void;
    executeJavaScript(code: string, userGesture?: boolean): Promise<unknown>;
    executeJavaScriptInIsolatedWorld(world: number, scripts: { code: string }[]): Promise<unknown>;
    capturePage(area?: Rectangle): Promise<NativeImage>;
    printToPDF(options: PrintOptions): Promise<Buffer>;
    getURL(): string;
    isLoading(): boolean;
    focus(): void;
    setAudioMuted(muted: boolean): void;
    setFrameRate(rate: number): void;
    setWindowOpenHandler(handler: (details: { url: string }) => WindowOpenAnswer): void;
    on(event: 'did-finish-load', listener: () => void): this;
    on(event: 'will-prevent-unload', listener: (event: PreventableEvent) => void): this;
    on(event: 'will-navigate', listener: (event: PreventableEvent, url: string) => void): this;
    on(
      event: 'console-message',
      listener: (details: { level: 'info' | 'warning' | 'error' | 'debug'; message: string }) => void,
    ): this;
    on(event: 'did-navigate' | 'did-fail-load' | 'did-stop-loading', listener: LoadListener): this;
    once(event: 'did-finish-load', listener: () => void): this;
    off(event: 'did-navigate' | 'did-fail-load' | 'did-stop-loading', listener: LoadListener): this;
  }
  export interface WebFrameMain {
    readonly url: string;
  }

  interface WebPreferences {
    preload?: string;
    session?: Session;
    sandbox?: boolean;
    contextIsolation?: boolean;
    nodeIntegration?: boolean;
    spellcheck?: boolean;
    offscreen?: boolean;
    backgroundThrottling?: boolean;
  }
  export interface BrowserWindowOptions extends Partial<Rectangle> {
    type?: 'panel';
    title?: string;
    icon?: string;
    minWidth?: number;
    minHeight?: number;
    show?: boolean;
    frame?: boolean;
    transparent?: boolean;
    hasShadow?: boolean;
    resizable?: boolean;
    movable?: boolean;
    minimizable?: boolean;
    maximizable?: boolean;
    fullscreenable?: boolean;
    focusable?: boolean;
    skipTaskbar?: boolean;
    alwaysOnTop?: boolean;
    enableLargerThanScreen?: boolean;
    useContentSize?: boolean;
    autoHideMenuBar?: boolean;
    backgroundColor?: string;
    titleBarStyle?: 'hiddenInset';
    trafficLightPosition?: Point;
    webPreferences?: WebPreferences;
  }

  export class BrowserWindow {
    static fromWebContents(contents: WebContents): BrowserWindow | null;
    constructor(options: BrowserWindowOptions);
    readonly webContents: WebContents;
    loadFile(file: string): Promise<void>;
    loadURL(url: string): Promise<void>;
    show(): void;
    showInactive(): void;
    hide(): void;
    focus(): void;
    close(): void;
    destroy(): void;
    restore(): void;
    isDestroyed(): boolean;
    isVisible(): boolean;
    isMinimized(): boolean;
    getBounds(): Rectangle;
    setBounds(bounds: Rectangle): void;
    setContentSize(width: number, height: number): void;
    setAlwaysOnTop(onTop: boolean, level?: 'screen-saver' | 'pop-up-menu', relative?: number): void;
    setVisibleOnAllWorkspaces(visible: boolean, options?: { visibleOnFullScreen: boolean }): void;
    setIgnoreMouseEvents(ignore: boolean, options?: { forward: boolean }): void;
    on(event: 'blur' | 'closed' | 'move' | 'resize', listener: () => void): this;
    on(event: 'page-title-updated', listener: (event: PreventableEvent) => void): this;
    once(event: 'ready-to-show', listener: () => void): this;
  }

  type HeadersAnswer = (response: { requestHeaders: Record<string, string> }) => void;
  export interface WebRequest {
    onBeforeSendHeaders(
      listener: (
        details: { url: string; requestHeaders: Record<string, string> },
        answer: HeadersAnswer,
      ) => void,
    ): void;
    onBeforeRequest(
      listener: (details: { url: string }, answer: (response: { cancel: boolean }) => void) => void,
    ): void;
  }
  type PermissionHandler = (
    contents: WebContents,
    permission: string,
    answer: (allowed: boolean) => void,
    details: { requestingUrl?: string },
  ) => void;
  type DisplayMediaHandler = (
    request: { frame: WebFrameMain | null },
    done: (streams: { video: WebFrameMain; audio: 'loopback' } | null) => void,
  ) => void;

  export interface Session {
    webRequest: WebRequest;
    cookies: { flushStore(): Promise<void> };
    getUserAgent(): string;
    setUserAgent(agent: string): void;
    resolveHost(host: string): Promise<{ endpoints: { address: string }[] }>;
    flushStorageData(): void;
    setPermissionRequestHandler(handler: PermissionHandler): void;
    setPermissionCheckHandler(handler: () => boolean): void;
    setDisplayMediaRequestHandler(handler: DisplayMediaHandler): void;
    on(event: 'will-download', listener: (event: PreventableEvent) => void): this;
  }
  export const session: { defaultSession: Session; fromPartition(partition: string): Session };

  interface App {
    readonly isPackaged: boolean;
    readonly dock?: { show(): Promise<void>; hide(): void; isVisible(): boolean };
    setName(name: string): void;
    requestSingleInstanceLock(): boolean;
    getPath(name: 'userData' | 'downloads'): string;
    getFileIcon(file: string, options: { size: 'normal' }): Promise<NativeImage>;
    whenReady(): Promise<void>;
    focus(options: { steal: boolean }): void;
    quit(): void;
    on(event: 'open-file', listener: (event: PreventableEvent, file: string) => void): this;
    on(
      event: 'will-quit' | 'before-quit' | 'window-all-closed' | 'activate' | 'second-instance',
      listener: () => void,
    ): this;
  }
  export const app: App;

  export interface MenuItemOptions {
    label?: string;
    type?: 'separator' | 'checkbox' | 'radio';
    accelerator?: string;
    enabled?: boolean;
    checked?: boolean;
    submenu?: MenuItemOptions[];
    click?: (item: { checked: boolean }) => void;
  }
  export interface Menu {
    popup(): void;
  }
  export const Menu: { buildFromTemplate(items: MenuItemOptions[]): Menu };
  export class Tray {
    constructor(image: NativeImage);
    setToolTip(text: string): void;
    setContextMenu(menu: Menu): void;
    on(event: 'click', listener: () => void): this;
  }

  interface ClipboardData {
    text?: string;
    html?: string;
    rtf?: string;
    image?: NativeImage;
  }
  export const clipboard: {
    availableFormats(): string[];
    readText(): string;
    readHTML(): string;
    readRTF(): string;
    readImage(): NativeImage;
    readBuffer(format: string): Buffer;
    writeText(text: string): void;
    writeBuffer(format: string, data: Buffer): void;
    write(data: ClipboardData): void;
    clear(): void;
  };

  interface CapturedSource {
    id: string;
    display_id: string;
    thumbnail: NativeImage;
  }
  export const desktopCapturer: {
    getSources(options: { types: ('screen' | 'window')[]; thumbnailSize: Size }): Promise<CapturedSource[]>;
  };
  export const dialog: {
    showOpenDialog(
      window: BrowserWindow,
      options: { properties: string[]; buttonLabel: string },
    ): Promise<{ filePaths: string[] }>;
  };
  export const globalShortcut: {
    register(keys: string, run: () => void): boolean;
    unregisterAll(): void;
  };
  export const ipcMain: {
    on(channel: string, listener: (event: IpcMainEvent, ...given: unknown[]) => void): void;
    handle(channel: string, listener: (event: IpcMainEvent, ...given: unknown[]) => unknown): void;
  };
  export const nativeImage: { createEmpty(): NativeImage; createFromPath(file: string): NativeImage };
  export const nativeTheme: { themeSource: 'dark' | 'light' | 'system' };
  export class Notification {
    constructor(options: { title: string; subtitle?: string; body: string });
    on(event: 'click', listener: () => void): this;
    on(event: 'failed', listener: (event: unknown, problem: string) => void): this;
    show(): void;
  }
  export const powerMonitor: {
    getSystemIdleTime(): number;
    isOnBatteryPower(): boolean;
    on(event: 'unlock-screen' | 'resume' | 'user-did-become-active', listener: () => void): void;
  };
  export const powerSaveBlocker: {
    start(kind: 'prevent-app-suspension' | 'prevent-display-sleep'): number;
    stop(id: number): boolean;
  };
  export const screen: {
    getAllDisplays(): Display[];
    getPrimaryDisplay(): Display;
    getDisplayNearestPoint(point: Point): Display;
    getDisplayMatching(area: Rectangle): Display;
    getCursorScreenPoint(): Point;
    on(event: 'display-metrics-changed' | 'display-added' | 'display-removed', listener: () => void): void;
  };
  export const shell: {
    openExternal(url: string): Promise<void>;
    openPath(file: string): Promise<string>;
    showItemInFolder(file: string): void;
  };
  export const systemPreferences: {
    isTrustedAccessibilityClient(prompt: boolean): boolean;
    getMediaAccessStatus(kind: 'screen' | 'microphone'): string;
    askForMediaAccess(kind: 'microphone'): Promise<boolean>;
  };

  export const contextBridge: { exposeInMainWorld(name: string, value: object): void };
  export const ipcRenderer: {
    on(channel: string, listener: (event: unknown, ...given: unknown[]) => void): unknown;
    send(channel: string, ...given: unknown[]): void;
    invoke(channel: string, ...given: unknown[]): Promise<unknown>;
  };
  export const webUtils: { getPathForFile(file: File): string };
}

declare namespace NodeJS {
  interface Process {
    resourcesPath?: string;
  }
}

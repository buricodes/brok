interface MacBridge {
  pathOf: (file: File) => string;
  pickFolders: () => Promise<string[] | null | undefined>;
}

declare global {
  interface Window {
    brokWindow?: MacBridge;
  }
}

export const macBridge = () => window.brokWindow;

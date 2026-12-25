export interface About {
  text?: string;
  app?: string;
  here?: boolean;
}

interface BarBridge {
  send: (text: string) => void;
  close: () => void;
  onOpen: (hear: (about: About | null) => void) => void;
}

declare global {
  interface Window {
    bar: BarBridge;
  }
}

import { createContext, useContext, type ReactNode } from 'react';

export type LookKind = 'image' | 'video' | 'drawing';
export type MenuSide = 'left' | 'center' | 'right';

export interface PlaceOptions {
  item?: string;
  agentId?: string;
  view?: string;
  routine?: string;
  task?: string;
}

export interface WindowActions {
  note: (words: string) => void;
  openPlace: (place: string, options?: PlaceOptions) => void;
  openSettings: (page: string) => void;
  lookCloser: (address: string, kind: LookKind, name: string) => void;
  revealFile: (path: string, mustOpen: boolean) => void;
  makePost: (rowId: string, words: string) => Promise<void>;
  toggleMenu: (anchor: Element, menu: ReactNode, side?: MenuSide) => void;
  closeMenu: () => void;
}

const nothing = () => {};

const ActionsContext = createContext<WindowActions>({
  note: nothing,
  openPlace: nothing,
  openSettings: nothing,
  lookCloser: nothing,
  revealFile: nothing,
  makePost: () => Promise.resolve(),
  toggleMenu: nothing,
  closeMenu: nothing,
});

export const WindowActionsProvider = ActionsContext.Provider;
export const useWindowActions = () => useContext(ActionsContext);

export const isPlainPress = (event: { metaKey: boolean; ctrlKey: boolean }) =>
  !event.metaKey && !event.ctrlKey;

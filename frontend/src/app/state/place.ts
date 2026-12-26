import { Store } from '@/lib/Store.ts';
import type { Deck } from '@shared/decks.ts';
import type { OpenedBot } from '@shared/botFile.ts';
import type { PlaceOptions } from '@/lib/windowActions.ts';

export const PLACE_NAMES = [
  'chat',
  'inbox',
  'day',
  'brain',
  'tasks',
  'hire',
  'ready',
  'share',
  'friend',
  'pages',
  'library',
  'meeting',
  'routines',
  'skill',
  'fresh',
  'about',
] as const;
export type PlaceName = (typeof PLACE_NAMES)[number];

export interface OpenOptions extends PlaceOptions {
  deck?: Deck;
  friend?: OpenedBot;
}
export interface OpenPlace {
  name: PlaceName;
  options: OpenOptions;
  opening: number;
}

class PlaceStore extends Store<OpenPlace> {
  constructor() {
    super({ name: 'chat', options: {}, opening: 0 });
  }

  is = (name: PlaceName) => this.state.name === name;

  show(name: PlaceName, options: OpenOptions = {}) {
    this.set({ name, options, opening: this.state.opening + 1 });
  }
}

export const isPlaceName = (name: string): name is PlaceName => PLACE_NAMES.some(known => known === name);

export const placeStore = new PlaceStore();
export const isChatOpen = () => placeStore.is('chat');

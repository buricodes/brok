import type { PlaceOptions } from '@/lib/windowActions.ts';
import { openChat } from './actions/chat.ts';
import { openTakeOver } from './actions/overlays.ts';
import { goToPlace } from './actions/places.ts';
import { openBotText } from './actions/sharing.ts';
import { attempt } from './state/note.ts';

interface MacDoor {
  openPage: (name: string, options?: PlaceOptions) => Promise<void>;
  openAgent: (botId: string) => Promise<void>;
  openTakeover: (botId: string) => void;
  BrokShare: { openText: (text: string) => Promise<void> };
  brokReady?: boolean;
}

declare global {
  interface Window extends Partial<MacDoor> {
    brokReady?: boolean;
  }
}

export const openMacDoor = () =>
  Object.assign(window, {
    openPage: (name, options) => attempt(() => goToPlace(name, options)),
    openAgent: botId => attempt(() => openChat(botId)),
    openTakeover: openTakeOver,
    BrokShare: { openText: openBotText },
  } satisfies MacDoor);

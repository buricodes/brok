import type { Said } from '@shared/finder.ts';
import type { TeamMate } from '@/components/TeamFace.tsx';

export type FinderIcon = 'add' | 'go' | 'said';
export type Group = 'Bots' | 'Do' | 'Go to' | 'Settings' | 'Said in a chat' | 'Ask';

export interface Thing {
  group: Group;
  name: string;
  note?: string;
  also?: string;
  icon?: FinderIcon;
  bot?: TeamMate;
  isPlain?: boolean;
  run: () => unknown;
}

export interface Around {
  things: Thing[];
  mainBot: string;
  mainName: string;
  chatWith: string;
}

export interface FinderActions {
  readThings: () => Around;
  nameOf: (agentId: string) => string | undefined;
  onAsk: (question: string) => unknown;
  onJump: (said: Said) => unknown;
}

import type { Arrangement } from '@shared/arrangement.ts';
import type { PicturedBot } from '@/components/BotFace.tsx';

export type BotState = 'work' | 'need' | 'new' | '';

export interface SidebarBot extends PicturedBot {
  members: PicturedBot[] | null;
  isHidden: boolean;
  state: BotState;
  draft: string;
}

export interface SidebarNews {
  place: string;
  mainBot: string;
  bots: SidebarBot[];
  arrangement: Arrangement;
  inbox: number;
  tasks: number;
  meeting: { clock: string; isPaused: boolean } | null;
  isHiddenOpen: boolean;
}

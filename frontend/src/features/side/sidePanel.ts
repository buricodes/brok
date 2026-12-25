import type { BotSkill, BackgroundItem, BotFileInfo } from '@shared/sidePanel.ts';
import type { Look } from '@/components/LookPicker.tsx';
import type { TeamMate } from '@/components/TeamFace.tsx';

export type SideTab = 'info' | 'background' | 'library' | 'computer';

export interface SideBot extends TeamMate {
  purpose: string;
  description: string;
  isRoom: boolean;
  look: Look;
}

export interface SideNews {
  opening: number;
  tab: SideTab;
  bot: SideBot;
  mainBot: string;
}

type Loaded =
  | { tab: 'info'; skills: BotSkill[] }
  | { tab: 'background'; items: BackgroundItem[] }
  | { tab: 'library'; files: BotFileInfo[] }
  | { tab: 'computer'; address: string; problem: string };
export type SideContent = Loaded & Pick<SideNews, 'opening' | 'bot'>;

export interface SideActions {
  onTab: (tab: SideTab) => void;
  onSaved: () => void;
  onShare: () => void;
  onDeleted: () => void;
  onReadSkill: (skillId: string) => void;
  onTakeOver: () => void;
  onStartFresh: () => void;
  onProblem: (problem: string) => void;
}

import type { ChatRow } from '@shared/chat.ts';
import type { MessageReaction } from '@shared/reactions.ts';
import type { TeamMate } from '@/components/TeamFace.tsx';

export interface ChatBot extends Omit<TeamMate, 'members'> {
  purpose?: string;
  isRoom: boolean;
  members: TeamMate[] | null;
  mayPost?: boolean;
  postName?: string;
  writesLong?: boolean;
}

export type ShowLarge = (address: string, kind: 'image' | 'video', name: string) => void;

export interface ChatTools {
  note: (words: string) => void;
  quote: (who: string, words: string, longest?: number) => void;
  showLarge: ShowLarge;
  changePosting: (botId: string, change: { xOn?: true; xLong?: true }) => void;
  ask: (words: string) => void;
  toggleReading: (rowId: string) => void;
  reply: (rowId: string) => void;
  react: (rowId: string, reaction: MessageReaction | null) => void;
  showEarlier: () => void;
  stopStep: () => Promise<boolean>;
  stopJob: () => void;
  answerRequests: (requests: string[], isAllowed: boolean) => Promise<boolean>;
  endHandOff: (requestId: string, isSkipped: boolean) => void;
  openComputer: () => void;
  startFresh: () => void;
  showRow: (rowId: string) => void;
  chooseModel: () => void;
  openPage: (pageId: string) => void;
  openFile: (place: string) => void;
}

export interface ChatAround {
  bot: ChatBot;
  mainBot: string;
  team: ChatBot[];
  isLive: boolean;
  userName: string;
  tools: ChatTools;
  handOff: string;
  answers: Record<string, string | undefined>;
}

export interface ChatNews extends ChatAround {
  visit: number;
  isBlank: boolean;
  hasMore: boolean;
  rows: ChatRow[];
  reading: string;
}

export const isWritten = ({ b }: ChatRow) => b.kind === 'message' || b.message?.type === 'text';
export const wordsOf = ({ b }: ChatRow) => (b.kind === 'message' ? b.content : b.message?.content) ?? '';

const NOBODY = { name: 'Bot', color: '', shape: '', isRoom: false, members: null };
export const botIn = ({ team }: ChatAround, id: string): ChatBot =>
  team.find(bot => bot.id === id) ?? { ...NOBODY, id };

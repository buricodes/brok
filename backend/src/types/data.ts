import type { FreelyCard, WorkCard } from '../../../shared/folders.ts';
import type { KeptFolder } from '../modules/folders/types.ts';
import type { AboutLine } from '../../../shared/aboutYou.ts';
import type { Learnt, NewsNote, SpaceAsk, TeamWork } from '../../../shared/postedCards.ts';
import type { PlacesFound, Plan, Weather } from '../../shared/handyCards.ts';
import type { MacWork } from '../../shared/macWork.ts';
import type { TalkNote } from '../../shared/talks.ts';
import type { Arrangement } from '../../shared/arrangement.ts';
import type { MessageReaction } from '../../shared/reactions.ts';
import type { KeyAccount } from '../modules/accounts/types.ts';
import type {
  BlockedSite,
  HarmlessText,
  OpenQuestion,
  QuestionDay,
  Rule,
} from '../modules/approvals/types.ts';
import type { ConnectedApp } from '../modules/apps/types.ts';
import type { BackgroundItem, ControlState } from '../modules/bots/types.ts';
import type { SavedDayMemory } from '../modules/day/types.ts';
import type { Bills, SpamFinds } from '../../shared/foundMail.ts';
import type { CardMail, EmailAccount } from '../modules/email/types.ts';
import type { GoogleFile, SavedUndo } from '../modules/google/types.ts';
import type { HelperIdeas, MadeBot } from '../modules/hire/types.ts';
import type { InboxItem, Reaction } from '../modules/inbox/types.ts';
import type { ApiKeys } from '../modules/gateway/types.ts';
import type { SavedLogin } from '../modules/logins/types.ts';
import type { Memory } from '../modules/memory/types.ts';
import type { SavedSeat } from '../modules/meetings/join/types.ts';
import type { Meeting, MeetingSettings } from '../modules/meetings/types.ts';
import type { Choice, LimitNote, Message, WaitingMessage } from '../modules/models/types.ts';
import type { StoredPage } from '../modules/pages/types.ts';
import type { KeptReaction } from '../modules/reactions/index.ts';
import type { Routine } from '../modules/routines/types.ts';
import type { SentTo } from '../modules/send/types.ts';
import type { Task } from '../modules/tasks/types.ts';
import type { UpdateNews } from '../modules/updates/types.ts';
import type { Saving } from '../modules/usage/types.ts';
import type { Watch, WatchDraft } from '../modules/watches/types.ts';
import type { NotesFolder } from '../modules/welcome/types.ts';
import type { PostedEntry } from '../modules/x/types.ts';

export interface Agent {
  id: string;
  name: string;
  kind: number;
  description?: string;
  purpose?: string;
  title?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
  persona?: string;
  personaHistory?: { text: string; at: number }[];
  lastReflectAt?: number;
  privateAt?: number;
  lane?: string;
  laneSeen?: Record<string, number>;
  model?: string;
  brain?: Choice | null;
  access?: string;
  sessionId?: string | null;
  sessionHome?: string;
  localSession?: string | null;
  quietNotes?: string[];
  contextTokens?: number;
  pastSessions?: { id: string; at: number; note?: { text: string; at: number } | null }[];
  handover?: Handover | null;
  handoverTriedAt?: number;
  routineNotes?: { name: string; at: number; said: string }[];
  spikeAlertDay?: number;
  avatarShape?: string;
  avatarUrl?: string;
  avatarVersion?: number;
  publicDescription?: string;
  role?: string;
  voiceId?: string;
  avatarColor?: string;
  faceColor?: string;
  memberAgentIds?: string[];
  background?: BackgroundItem[];
  blockedTools?: string[];
  privateLogins?: boolean;
  reachRules?: string;
  newsLength?: number;
  learnt?: Learnt[];
  notify?: string;
  askAgain?: string;
  films?: string;
  checks?: string;
  hidden?: boolean;
  reactions?: KeptReaction[];
  origin?: string;
  xPosting?: boolean;
  account?: string;
  freshFrom?: string;
  firstJob?: string;
  firstJobAt?: number;
  wantsFresh?: boolean;
  xLong?: boolean;
  xHandle?: string;
  xLast?: number;
  xLog?: PostedEntry[];
}

export interface AccountLimit {
  at: number;
  message: string;
}
export interface Handover {
  text: string;
  recent: { from: string; at: number; text: string }[];
  at: number;
}

export interface RowBody {
  id: string;
  kind: string;
  timestampMs: number;
  role?: string;
  content?: string;
  text?: string;
  isStreaming?: boolean;
  waiting?: boolean;
  aside?: boolean;
  lookup?: boolean;
  reaction?: MessageReaction;
  stall?: boolean;
  name?: string;
  summary?: string;
  status?: string;
  result?: string;
  toolCallId?: string;
  doneMs?: number;
  detail?: StepDetail;
  limit?: LimitNote;
  message?: CardMessage;
  replyTo?: string;
  fromAgent?: { id: string; name: string };
  toAgent?: { id: string };
  author?: { id: string; name: string };
  [more: string]: unknown;
}

export interface StepDetail {
  cmd?: string;
  query?: string;
  file?: string;
  url?: string;
  app?: string;
  act?: string;
  edit?: { old: string; new: string; more?: number };
}

export interface CardMessage {
  type: string;
  content?: string;
  mail?: CardMail;
  bills?: Bills;
  spam?: SpamFinds;
  talk?: TalkNote;
  mac?: MacWork;
  places?: PlacesFound;
  weather?: Weather;
  team?: TeamWork;
  space?: SpaceAsk;
  news?: NewsNote;
  plan?: Plan;
  work?: WorkCard;
  freely?: FreelyCard;
  [more: string]: unknown;
}

export interface Row {
  seq: number;
  updatedSeq: number;
  entryId: string;
  kind: string;
  body: RowBody;
}

export interface UsageRow {
  at: number;
  agentId: string;
  source: string;
  costUsd: number;
  input?: number;
  cacheRead?: number;
  cacheWrite?: number;
  output?: number;
  tokens?: number;
  ms?: number;
  ok?: boolean;
  account?: string;
  via?: string;
  provider?: string;
  backfilled?: boolean;
}

export interface Settings {
  mainAgentId?: string;
  firstName?: string;
  lastName?: string;
  createdAt?: number;
  updatedAtMs?: number;
  termsSeenAtMs?: number;
  tzOverride?: string;
  autoReview?: {
    isEnabled: boolean;
    allowInstructions: string[];
    blockInstructions: string[];
    approvalMode: number;
  };
  alwaysAllow?: string[];
  dockerWasReady?: boolean;
  botRules?: Rule[];
  libraryPins?: string[];
  arrangement?: Arrangement;
  blockedSites?: BlockedSite[];
  harmless?: HarmlessText[];
  notes?: NotesFolder;
  welcomedAt?: number;
  welcomeBrain?: string;
  metAt?: number;
  noHelperIdeas?: boolean;
  sentTo?: SentTo;
  billsGoTo?: string;
  noWeeklySpam?: boolean;
  spaceAskedAt?: number;
  aboutYou?: AboutLine[];
  googleOut?: Record<string, boolean>;
}

export interface Db {
  agents: Record<string, Agent>;
  settings: Settings;
  transcripts: Record<string, Row[]>;
  talks?: TalkNote[];
  lookups?: { agentId: string; title: string }[];
  routines: Record<string, Routine>;
  skills: Record<string, unknown>;
  memories: Memory[];
  tasks: Record<string, Task[]>;
  kv: Record<string, unknown>;
  apiHistory?: Record<string, Message[]>;
  memoryRejects?: string[];
  emailAccounts?: EmailAccount[];
  usage?: UsageRow[];
  usageBackfilled?: boolean;
  accountLimits?: Record<string, AccountLimit>;
  accountLabels?: Record<string, string>;
  apiKeys?: ApiKeys;
  apiKeyAccounts?: KeyAccount[];
  lastAutoBackup?: number;
  inbox?: InboxItem[];
  inboxFeedback?: Record<string, Reaction[]>;
  control?: ControlState;
  update?: UpdateNews;
  lastBriefDay?: string;
  lastBriefAt?: number;
  lastIdeasDay?: string;
  day?: SavedDayMemory;
  meetings?: Record<string, Meeting>;
  meetingSettings?: MeetingSettings;
  meetingSeats?: Record<string, SavedSeat>;
  apps?: Record<string, ConnectedApp>;
  watches?: Record<string, Watch>;
  watchDrafts?: Record<string, WatchDraft>;
  pages?: Record<string, StoredPage>;
  savings?: Record<string, Saving>;
  later?: Record<string, WaitingMessage>;
  knownSites?: Record<string, number>;
  macWays?: { id: string; goal: string; app: string; steps: string[]; usedAt: number }[];
  askAgain?: Record<string, OpenQuestion>;
  askAgainDay?: QuestionDay;
  signins?: SavedLogin[];
  gfiles?: Record<string, GoogleFile>;
  gundo?: Record<string, SavedUndo>;
  helperDrafts?: MadeBot[];
  helperIdeas?: HelperIdeas;
  folders?: Record<string, KeptFolder>;
}

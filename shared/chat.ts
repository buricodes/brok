import type { Check } from './checks.ts';
import type { FreelyCard, WorkCard } from './folders.ts';
import type { Film } from './film.ts';
import type { PageNews } from './pages.ts';
import type { Reminder } from './reminder.ts';
import type { Bills, SpamFinds } from './foundMail.ts';
import type { Mail } from './mailCard.ts';
import type { PostCard } from './postCard.ts';
import type { MessageReaction } from './reactions.ts';
import type { Approval } from './approval.ts';
import type { SentFile, SentThing } from './sent.ts';
import type { WatchDraft, WatchNews } from './watches.ts';
import type { FormRequest, Question, SecretRequest, TextDraft, UsageLimit } from './simpleCards.ts';
import type { StepDetail } from './work.ts';
import type { PullWatch } from './pullWatch.ts';
import type { XMessage } from './xMessage.ts';
import type { MacWork } from './macWork.ts';
import type { TalkNote } from './talks.ts';
import type { NewsNote, SpaceAsk, TeamWork } from './postedCards.ts';
import type { PlacesFound, Plan, Weather } from './handyCards.ts';

export interface CardMessage {
  type?: string;
  content?: string;
  url?: string;
  name?: string;
  alt?: string;
  approval?: Approval;
  film?: Film;
  again?: Reminder;
  draft?: WatchDraft | TextDraft;
  card?: PageNews | WatchNews;
  mail?: Mail;
  bills?: Bills;
  spam?: SpamFinds;
  talk?: TalkNote;
  mac?: MacWork;
  places?: PlacesFound;
  weather?: Weather;
  plan?: Plan;
  team?: TeamWork;
  space?: SpaceAsk;
  news?: NewsNote;
  work?: WorkCard;
  freely?: FreelyCard;
  x?: PostCard;
  dm?: XMessage;
  pull?: PullWatch;
  ask?: unknown;
  trick?: unknown;
  widget?: Question;
  formRequest?: FormRequest;
  secretRequest?: SecretRequest;
}

export interface RowBody extends Partial<SentFile> {
  kind: string;
  role?: string;
  content?: string;
  text?: string;
  timestampMs?: number;
  isStreaming?: boolean;
  aside?: boolean;
  lookup?: boolean;
  reaction?: MessageReaction;
  waiting?: boolean;
  check?: Check;
  stall?: boolean;
  replyTo?: string;
  status?: string;
  limit?: UsageLimit;
  boxRequestId?: string;
  author?: { id?: string; name: string };
  fromAgent?: { id: string; name: string };
  sent?: SentThing;
  message?: CardMessage;
  agentId?: string;
  summary?: string;
  detail?: StepDetail;
  result?: string;
  doneMs?: number;
  boxInstruction?: string;
  boxResolution?: string;
  formResolution?: string;
  secretProvided?: boolean;
  draftSendState?: string;
  draftSendError?: string;
}

export interface ChatRow {
  id: string;
  seq?: number;
  b: RowBody;
}

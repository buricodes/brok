import type { AnsweredPost, PostNumbers, PostStatus } from '../../../shared/postCard.ts';

export type { PostStatus };

export type Reason =
  'fail' | 'long' | 'gone' | 'closed' | 'check' | 'out' | 'who' | 'unsure' | 'late' | 'part';
export interface Fault {
  why: Reason;
  text: string;
}
export interface Failure extends Fault {
  ids?: string[];
}

export interface PostLink {
  handle: string;
  id: string;
  url: string;
}
export interface FoundLink extends PostLink {
  index: number;
}

export interface Clip {
  path: string;
  name: string;
  size: number;
  at: number;
}
export interface Post {
  id: string;
  text: string;
  clip: string;
}
export type OriginalPost = AnsweredPost & PostLink;
export interface Numbers extends PostNumbers {
  replies?: number | null;
  at?: number;
}

export interface Item {
  id: string;
  to: OriginalPost | null;
  posts: Post[];
  clips: Clip[];
  status: PostStatus;
  fault?: Fault | null;
  rev?: number;
  anyway?: boolean;
  at?: number;
  waitMs?: number;
  planned?: boolean;
  sending?: boolean;
  postedAt?: number;
  ids?: string[];
  url?: string;
  looks?: number;
  stats?: Numbers;
}
export interface Card {
  id: string;
  title: string;
  items: Item[];
  best?: number | null;
  from?: string;
}
export interface PlacedItem {
  agentId: string;
  cardId: string;
  item: Item;
}

export interface PostedEntry {
  at: number;
  id: string;
  reply: boolean;
  text: string;
  clip: string;
  views?: number;
  likes?: number;
}

export interface Draft {
  text?: unknown;
  thread?: unknown;
  clip?: string | null;
  other_clips?: string[];
  reply_to?: string;
  author?: unknown;
  post_text?: unknown;
  posted_at?: string;
  views?: unknown;
  replies?: unknown;
}
export interface DraftRequest {
  title?: unknown;
  items?: Draft | Draft[];
  change?: unknown;
}

export interface CardRequest {
  agentId: unknown;
  id?: unknown;
  item?: unknown;
}
export interface ItemRequest extends CardRequest {
  posts?: unknown;
  post?: unknown;
  at?: unknown;
  path?: unknown;
  name?: unknown;
}

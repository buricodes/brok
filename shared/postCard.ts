export interface PostClip {
  path: string;
  name: string;
  at?: number;
}

export interface PostPart {
  id: string;
  text: string;
  clip: string;
}

export interface AnsweredPost {
  url: string;
  handle: string;
  name: string;
  text: string;
  at: number;
  views: number;
  replies: number;
}

export interface PostNumbers {
  views?: number | null;
  likes?: number | null;
  none?: boolean;
  gone?: boolean;
  well?: boolean;
}

export type PostStatus = 'edit' | 'wait' | 'later' | 'posting' | 'posted' | 'skipped' | 'unsure';

export interface PostItem {
  id: string;
  to: AnsweredPost | null;
  posts: PostPart[];
  clips: PostClip[];
  status: PostStatus;
  fault?: { why: string; text: string } | null;
  rev?: number;
  anyway?: boolean;
  at?: number;
  waitMs?: number;
  planned?: boolean;
  sending?: boolean;
  postedAt?: number;
  url?: string;
  stats?: PostNumbers;
}

export interface PostCard {
  id: string;
  title: string;
  items: PostItem[];
  best?: number | null;
}

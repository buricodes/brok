export interface InboxItem {
  id: string;
  at: number;
  botId: string;
  botName: string;
  section: string;
  title: string;
  message: string;
  key: string | null;
  level: string;
  count: number;
  read: boolean;
  feed?: boolean;
  briefed?: boolean;
  recoveredAt?: number;
  verdict?: string;
}

export interface NewInboxItem {
  botId: string;
  section: string;
  title?: string;
  message?: string;
  key?: string | null;
  level?: string;
  feed?: boolean;
}

export interface Reaction {
  at: number;
  verdict: string;
  title: string;
}

export interface BriefPick {
  item: InboxItem;
  why: string;
}

export interface Brief {
  intro: string;
  picks: BriefPick[];
}

export interface Idea {
  title: string;
  ask: string;
}

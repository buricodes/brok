import type { FilmRequest } from '../film/types.ts';

export interface Look {
  id: string;
  at: number;
  tree: string;
  title: string;
  files: number;
  picture?: string;
}
export interface PlaceToSee extends Pick<FilmRequest, 'url' | 'file' | 'also_ports'> {
  steps?: unknown[];
}
export interface KeptFolder {
  id: string;
  path: string;
  name: string;
  made?: string[];
  open?: { agentId: string; before: string; at: number };
  now: string;
  looks: Look[];
  freeFor: string[];
  offeredTo?: string[];
  seen?: PlaceToSee;
}
export interface FolderJob {
  before: string;
  keeps?: string[] | null;
}
export interface BotJob {
  isOpen?: boolean;
  at: number;
  title: string;
  folders: Map<string, FolderJob>;
  shown?: string;
  asked: Map<string, string[]>;
}
export interface JobEnd {
  worked: boolean;
  isHidden: boolean;
}
export interface Change {
  folder: KeptFolder;
  before: Look;
  after: Look;
}

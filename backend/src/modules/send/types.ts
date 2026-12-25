export type PlainKind = 'link' | 'picture' | 'files' | 'pictures' | 'screen';
export type Kind = 'text' | PlainKind;

export interface Source {
  app: string;
  title: string;
  url: string;
}

interface SentMaterial {
  paths: string[];
  name?: string;
  link?: string;
  note?: string;
}
export interface TextMaterial extends SentMaterial {
  kind: 'text';
  text: string;
}
export interface PlainMaterial extends SentMaterial {
  kind: PlainKind;
  text?: undefined;
}
export type Material = TextMaterial | PlainMaterial;
export type Item = Material & { from: Source };
export type WaitingItem = Item & { at: number };

export interface GivenItem {
  kind: string;
  app?: unknown;
  title?: unknown;
  pageUrl?: unknown;
  text?: unknown;
  url?: unknown;
  name?: unknown;
  shot?: string;
  pictureUrl?: unknown;
  paths?: string[];
}
export interface SendRequest {
  id: string;
  botId: string;
  words?: unknown;
}

export type SentTo = Partial<Record<Kind, string[]>>;

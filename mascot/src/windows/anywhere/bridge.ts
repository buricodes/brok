export interface Point {
  x: number;
  y: number;
}
export interface OfferedBot {
  id: string;
  name: string;
  color?: string;
  shape?: string;
  main?: boolean;
  paused?: boolean;
  busy?: boolean;
}
export interface Offer {
  kind: string;
  text?: string;
  name?: string;
  from: { app?: string; what?: string };
  pictures: string[];
  ask: string[];
  bots: OfferedBot[];
  pick: string;
}

interface Shown<Kind extends string> {
  kind: Kind;
  view: number;
  at: Point;
}
export interface MenuShown extends Shown<'menu'> {
  app: string;
  text: string;
  some?: boolean;
  secure?: boolean;
  canPutBack?: boolean;
}
export interface PillShown extends Shown<'pill'> {
  state: 'busy' | 'done' | 'bad';
  text: string;
  undo?: boolean;
}
export interface ResultShown extends Shown<'result'> {
  title: string;
  text: string;
}
export interface SnippetShown extends Shown<'snippet'> {
  text: string;
}
export interface CardShown extends Shown<'card'> {
  offer: Offer;
  inNotch?: boolean;
}
export interface SentShown extends Shown<'sent'> {
  bot: OfferedBot;
  messageId?: string;
  busy?: boolean;
}
export type Showing = MenuShown | PillShown | ResultShown | SnippetShown | CardShown | SentShown;
export type AnywhereNews = Showing | { kind: 'fault'; text: string } | { kind: 'blur' };

interface AnywhereBridge {
  on: (hear: (news: AnywhereNews) => void) => void;
  send: (what: string, data?: unknown) => void;
}

declare global {
  interface Window {
    anywhere: AnywhereBridge;
  }
}

export const tellMac = (what: string, data?: unknown) => window.anywhere.send(what, data);

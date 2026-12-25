export interface SavedLogin {
  id: string;
  site: string;
  name: string;
  user: string;
  bots: string[];
  ask: boolean;
  at: number;
  usedAt?: number;
}

export interface LoginChoice {
  id: string;
  user: string;
  used: number;
  at: number;
}

export interface LoginAsk {
  status: string;
  site: string;
  host: string;
  name: string;
  why: string;
  options: LoginChoice[];
  pick: string;
  shot: string;
  fault: string;
  auto: boolean;
  user?: string;
  always?: boolean;
}

export interface Credentials {
  user: string;
  pass: string;
}

export interface PageFields {
  user: boolean;
  pass: boolean;
  many: boolean;
  fresh: boolean;
  code: boolean;
  title: string;
}

export interface SignInPage extends PageFields {
  id: string;
  site: string;
  host: string;
}

export interface TypingResult {
  state: string;
  text?: string;
}

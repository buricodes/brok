export interface AppIcon {
  icon: string;
  name: string;
}

export interface MadeBot {
  id: string;
  made: true;
  name: string;
  purpose: string;
  what: string;
  first: string;
  shape: string;
  color: string;
  apps: AppIcon[];
  instructions: string;
  routines: never[];
  because?: string;
}

export interface HelperIdea {
  id: string;
  title: string;
  text: string;
}
export interface HelperIdeas {
  at: number;
  list: HelperIdea[];
  no: string[];
}

export interface HelperBot {
  id: string;
  name: string;
  shape: string;
  color: string;
  purpose: string;
  what: string;
  first: string;
  apps: AppIcon[];
  made?: boolean;
  because?: string;
}

export interface TextAndChoices {
  text?: string;
  picked?: string[];
  off?: string[];
  think?: boolean;
}

export interface RawHelper {
  id?: unknown;
  name?: unknown;
  purpose?: unknown;
  what?: unknown;
  first?: unknown;
  needs?: unknown;
  because?: unknown;
}

export interface ApiKeys {
  team: string;
  bots: Record<string, string>;
}

export interface Reply {
  status: number;
  body: object;
}

export interface Delivered {
  ok: boolean;
  reply?: string | null;
  note?: string;
  timedOut?: boolean;
}

export interface Workers {
  sendUserMessage: (botId: string, text: string, whenDone: (ok: boolean, said?: string) => void) => unknown;
  interrupt: (botId: string) => unknown;
}
export interface Rooms {
  onUserMessage: (roomId: string, text: string) => unknown;
}

export interface MacStep {
  words: string;
  kind?: string;
  at: number;
  ms?: number;
  isEarly?: boolean;
}

export interface MacWork {
  status: 'working' | 'done' | 'stopped' | 'unfinished';
  startedAt: number;
  endedAt?: number;
  where: string;
  isWaiting: boolean;
  steps: MacStep[];
}

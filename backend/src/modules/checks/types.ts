import type { PlaceToSee } from '../folders/index.ts';

export interface FinishedWork {
  agentId: string;
  asked: string;
  said?: string;
  worked: boolean;
  isHidden: boolean;
  isRoutine: boolean;
  isStopped: boolean;
  seen?: PlaceToSee;
}
export interface RowPlace {
  agentId: string;
  rowId: string;
}
export interface OpenCheck extends RowPlace {
  seen: PlaceToSee;
}
export interface ChecksEngine {
  runFresh: (
    agentId: string,
    text: string,
    onDone: (worked: boolean, said?: string) => void,
    tid: string,
  ) => void;
  sendUserMessage: (agentId: string, text: string) => unknown;
  interrupt: (agentId: string) => void;
  runningIds: () => string[];
  runningChat: (agentId: string) => string;
  dropWaiting: (agentId: string, tid: string) => void;
  isFull: () => boolean;
  quickJson: (prompt: string, ms?: number) => Promise<unknown>;
}

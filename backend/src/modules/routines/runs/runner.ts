import type { Report, StartTurn } from '../types.ts';

interface Runner {
  startTurn: StartTurn;
  report: Report;
}
let runner: Runner | null = null;

export const connectRunner = (startTurn: StartTurn, report: Report) => {
  runner = { startTurn, report };
};
export const isConnected = () => !!runner;
export const startTurn: StartTurn = (...turn) => runner!.startTurn(...turn);
export const report: Report = (...news) => runner?.report?.(...news);

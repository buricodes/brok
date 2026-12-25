import { GatewayFailure } from './gateway.ts';

const EXIT = { error: 1, noKey: 2, notRunning: 3, paused: 4 };
const CONFLICT = 409;
const NO_KEY =
  'no team key. Make one in Brok, Settings, Apps (it is saved for this command), or set BROK_KEY.';
const NOT_RUNNING = 'Brok is not running.';

export type Say = (answer: object, text: string) => void;

export const sayWith =
  (isJson: boolean): Say =>
  (answer, text) =>
    console.log(isJson ? JSON.stringify(answer, null, 2) : text);

function explain(error: unknown) {
  if (!(error instanceof GatewayFailure)) return { message: (error as Error).message, code: EXIT.error };
  if (error.kind === 'noKey') return { message: NO_KEY, code: EXIT.noKey };
  if (error.kind === 'notRunning') return { message: NOT_RUNNING, code: EXIT.notRunning };
  return { message: error.message, code: error.status === CONFLICT ? EXIT.paused : EXIT.error };
}

export function fail(error: unknown, isJson: boolean) {
  const { message, code } = explain(error);
  if (isJson) console.log(JSON.stringify({ error: message }));
  else console.error('brok: ' + message);
  process.exit(code);
}

import childProcess from 'node:child_process';
import { EventEmitter } from 'node:events';
import { syncBuiltinESMExports } from 'node:module';

export function useFakePrograms(answer) {
  const started = [];
  childProcess.execFile = (program, given, options, done) => {
    const call = { program, given, options, input: undefined };
    started.push(call);
    const child = new EventEmitter();
    child.stdin = Object.assign(new EventEmitter(), { end: input => (call.input = input) });
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    const finish = typeof options === 'function' ? options : done;
    setImmediate(async () => {
      const {
        error,
        out = '',
        err = '',
      } = (await answer(call, child)) || {
        error: new Error(`A test tried to start ${program}`),
      };
      finish?.(error || null, out, err);
    });
    return child;
  };
  syncBuiltinESMExports();
  return started;
}

export const failure = (message, code = 1) => ({
  error: Object.assign(new Error(message), { code }),
  err: message,
});

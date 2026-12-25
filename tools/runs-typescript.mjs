import path from 'node:path';
import { execFileSync } from 'node:child_process';

const TRY = `import('./shared/answer.ts').then(({ failureSchema }) => {
  if (!failureSchema.safeParse({ error: 'no', more: 1 }).data.more) throw new Error('fields went missing');
})`;

/** The packaged app starts the backend itself. This stops the build when it can not run our TypeScript. */
export function checkTypeScriptRuns(program, backend) {
  execFileSync(path.resolve(program), ['--input-type=module', '--eval', `await ${TRY}`], {
    cwd: backend,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: 'inherit',
  });
}

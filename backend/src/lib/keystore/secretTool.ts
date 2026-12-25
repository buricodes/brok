import { execFileSync, spawnSync } from 'node:child_process';
import { type KeyPlace, Locked } from './place.ts';

const PROGRAM = 'secret-tool';
const NOT_FOUND = 1;

const about = (service: string, account: string) => ['service', service, 'account', account];

export const secretTool: KeyPlace = {
  read(service, account) {
    try {
      return execFileSync(PROGRAM, ['lookup', ...about(service, account)], {
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim();
    } catch {
      return '';
    }
  },
  look(service, account) {
    const { status, stdout, stderr } = spawnSync(PROGRAM, ['lookup', ...about(service, account)], {
      encoding: 'utf8',
    });
    if (status === 0) return stdout.trim();
    if (status === NOT_FOUND && !stderr.trim()) return '';
    throw new Locked('Brok could not open your password store just now. Unlock it and try again.');
  },
  write(service, account, value) {
    const label = ['--label', `${service} ${account}`];
    spawnSync(PROGRAM, ['store', ...label, ...about(service, account)], { input: value });
  },
  remove(service, account) {
    spawnSync(PROGRAM, ['clear', ...about(service, account)], { stdio: 'ignore' });
  },
};

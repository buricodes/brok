import type { Accounts } from '@shared/accounts.ts';
import { Store } from '@/lib/Store.ts';
import { wait } from '@/lib/wait.ts';

const LOOK_EVERY_MS = 3000;

export class SignIn extends Store<string> {
  constructor() {
    super('');
  }

  async follow(id: string, look: () => Promise<Accounts>) {
    this.set(id);
    let now: Accounts | null;
    do {
      await wait(LOOK_EVERY_MS);
      now = await look().catch(() => null);
    } while (!now || now.signingIn.includes(id));
    this.set('');
    return now.accounts.some(account => account.id === id);
  }
}

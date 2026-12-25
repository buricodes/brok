import { accountSchema, newsOfUpdateSchema, setUpLeftSchema, type NewsOfUpdate } from '@shared/window.ts';
import { callBrok, getFromBrok } from '@/lib/api.ts';
import { Store } from '@/lib/Store.ts';

interface AccountState {
  name: string;
  percent: number;
  setUpLeft: string[];
  update: NewsOfUpdate | null;
}

class AccountStore extends Store<AccountState> {
  constructor() {
    super({ name: '', percent: 0, setUpLeft: [], update: null });
  }

  loadAccount = () =>
    this.#load(async () => {
      const { name, percent } = await callBrok('account', {}, accountSchema);
      return { name: name ?? '', percent: percent ?? 0 };
    });

  loadSetUpLeft = () =>
    this.#load(async () => ({ setUpLeft: (await callBrok('welcome-left', {}, setUpLeftSchema)).left }));

  loadUpdate = () =>
    this.#load(async () => ({ update: await getFromBrok('/brok/update', newsOfUpdateSchema) }));

  async #load(read: () => Promise<Partial<AccountState>>) {
    const part = await read().catch(() => ({}));
    this.set({ ...this.state, ...part });
  }
}

export const account = new AccountStore();

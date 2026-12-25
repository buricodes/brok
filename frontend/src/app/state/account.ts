import { accountSchema, newsOfUpdateSchema, setUpLeftSchema, type NewsOfUpdate } from '@shared/window.ts';
import { callBrok, getFromBrok } from '@/lib/api.ts';
import { Store } from '@/lib/Store.ts';

interface AccountState {
  name: string;
  percent: number;
  setUpLeft: string[];
  update: NewsOfUpdate | null;
}

const FOLLOW_EVERY_MS = 1000;

class AccountStore extends Store<AccountState> {
  #following: ReturnType<typeof setTimeout> | undefined;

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

  loadUpdate = async () => {
    clearTimeout(this.#following);
    await this.#load(async () => ({ update: await getFromBrok('/brok/update', newsOfUpdateSchema) }));
    clearTimeout(this.#following);
    const { progress } = this.state.update ?? {};
    if (progress && progress.phase !== 'failed')
      this.#following = setTimeout(() => void this.loadUpdate(), FOLLOW_EVERY_MS);
  };

  async #load(read: () => Promise<Partial<AccountState>>) {
    const part = await read().catch(() => ({}));
    this.set({ ...this.state, ...part });
  }
}

export const account = new AccountStore();

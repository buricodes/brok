import * as Config from '../../config/config.ts';
import * as Platform from '../../lib/platform.ts';
import { call } from '../../lib/rpc.ts';
import { Keys } from '../accounts/index.ts';
import * as BotComputer from '../computers/index.ts';
import { Deepgram } from '../voice/index.ts';
import { localPick, readyBrain, signedInAccount, sizeOf, THINKERS } from './brains.ts';
import { ITEMS } from './guides/index.ts';
import { HERE } from './here.ts';
import { itemState } from './itemState.ts';
import { out } from './notes/notes.ts';
import { vaults } from './notes/vaults.ts';
import type { MacPermissions } from './permissions.ts';
import { areAllGranted, permissions } from './permissions.ts';
import {
  bots,
  chosenBrain,
  emailAddresses,
  hasMetUser,
  isWelcomed,
  rememberDockerReady,
} from './repository.ts';
import { wait } from '../../lib/wait.ts';

const LONGEST_WAIT = 6000;
const MOST_VAULTS = 4;
const STARTERS = ['welcome', 'ready'];

type Computer = Awaited<ReturnType<typeof BotComputer.info>>;

export const settled = <Value, Otherwise>(asked: Promise<Value>, otherwise: Otherwise) =>
  Promise.race([asked.catch(() => otherwise), wait(LONGEST_WAIT).then(() => otherwise)]);

function isFresh() {
  if (isWelcomed()) return false;
  const { agentId } = call('BotService/EnsureDefaultMainAgent') as { agentId: string };
  return bots().every(bot => bot.id === agentId || STARTERS.includes(bot.origin!));
}

const BRAIN_WORDS: Record<string, () => string> = {
  local: () => `${Config.get().apiModel} on ${HERE}`,
  key: () => 'Using your key',
  claude: () => 'Using your Claude plan',
};

function notesWords(folder: ReturnType<typeof out>) {
  if (!folder || folder.missing) return hasMetUser() ? 'Brok asks you in the chat' : '';
  if (!folder.count) return `${folder.name}, empty for now`;
  return `${folder.name}, ${folder.count} ${folder.count === 1 ? 'note' : 'notes'}`;
}

interface Found {
  brain: string;
  computer: Partial<Computer>;
  mac: MacPermissions | null;
  folder: ReturnType<typeof out>;
}
const readyWords = ({ brain, computer, mac, folder }: Found): Record<string, string> => ({
  brain: BRAIN_WORDS[brain]?.() ?? '',
  docker: computer.imageReady ? 'Every Bot has a computer' : '',
  voice: Deepgram.enabled() ? 'Brok can hear and speak' : '',
  mac: mac && areAllGranted(mac) ? 'All three are on' : '',
  notes: notesWords(folder),
  email: emailAddresses().join(', '),
});

export async function page({ brain: wanted }: { brain?: string } = {}) {
  const [account, computer, mac] = await Promise.all([
    settled(signedInAccount(), null),
    settled(BotComputer.info(), {} as Partial<Computer>),
    Platform.MAC ? settled(permissions(), null) : null,
  ]);
  const brain = readyBrain(!!account);
  const folder = out();
  const ready = readyWords({ brain, computer, mac, folder });
  if (computer.imageReady) rememberDockerReady();
  const items = ITEMS.map(item => [item, itemState(item, { wanted, brain, how: ready[item]! })] as const);
  const model = localPick();
  return {
    fresh: isFresh(),
    welcomed: isWelcomed(),
    mac: Platform.MAC,
    here: HERE,
    brain: brain || chosenBrain() || 'claude',
    items: Object.fromEntries(items),
    about: { folder, vaults: vaults().slice(0, MOST_VAULTS), met: hasMetUser() },
    local: model && Math.round(sizeOf(model)),
    mem: Config.machine().memGB,
    providers: Keys.SERVICES.filter(({ id }) => THINKERS.includes(id)).map(({ id, name }) => ({ id, name })),
  };
}

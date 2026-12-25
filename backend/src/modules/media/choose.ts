import { keyOf } from './keys.ts';
import { PROVIDERS } from './providers.ts';
import { chosenProvider, firstWithKey } from './settings.ts';
import type { Kind } from './types.ts';

function checkedProvider(kind: Kind, wanted: string) {
  if (wanted === 'free' && kind === 'image') return 'free';
  const provider = PROVIDERS[wanted];
  if (!provider) throw new Error(`Unknown provider ${wanted}. Use ${Object.keys(PROVIDERS).join(', ')}.`);
  if (!keyOf(wanted))
    throw new Error(`No ${provider.name} key yet. Ask the user to add one in Settings, Accounts and keys.`);
  return wanted;
}

export function chooseProvider(kind: Kind, asked: string | undefined): string {
  const wanted = asked && asked !== 'auto' ? asked : chosenProvider(kind);
  if (wanted) return checkedProvider(kind, wanted);
  const provider = firstWithKey(kind);
  if (provider) return provider;
  if (kind === 'image') return 'free';
  throw new Error(
    'Video needs a key from OpenAI, Google, fal or Replicate. Ask the user to add one in Settings, Accounts and keys (or tell them where to get one), then try again.',
  );
}

import type { PageTools } from '../tools.ts';
import { ABOUT, commonSenders, DOES } from './startWords.ts';
import type { Start } from './useStart.ts';

export type SlotName = 'account' | 'who' | 'file' | 'about' | 'bot' | 'does';

export interface SlotChoice {
  text: string;
  detail?: string;
  onPick: () => unknown;
}

function senders({ emails, changeWhen }: Start): SlotChoice[] {
  const known: SlotChoice = {
    text: 'from someone I know',
    onPick: () => changeWhen({ from: undefined, known: true }),
  };
  return [
    { text: 'from anyone', onPick: () => changeWhen({ from: undefined, known: undefined }) },
    ...(emails.knows ? [known] : []),
    ...commonSenders(emails.list).map(({ name, address }) => ({
      text: `from ${name}`,
      detail: name === address ? '' : address,
      onPick: () => changeWhen({ from: [address.includes('@') ? address : name], known: undefined }),
    })),
  ];
}

export function choicesFor(slot: SlotName, start: Start, { bots }: PageTools): SlotChoice[] {
  const { emails, changeWhen, chooseAccount, chooseBot, chooseWork } = start;
  switch (slot) {
    case 'who':
      return senders(start);
    case 'file':
      return [
        { text: 'with or without a file', onPick: () => changeWhen({ file: undefined }) },
        { text: 'with a file', onPick: () => changeWhen({ file: true }) },
      ];
    case 'about':
      return ABOUT.map(([text, about]) => ({ text, onPick: () => changeWhen({ about }) }));
    case 'does':
      return DOES.map(text => ({ text, onPick: () => chooseWork(text) }));
    case 'bot':
      return bots.map(bot => ({ text: bot.name, onPick: () => chooseBot(bot.id) }));
    case 'account':
      return [
        { text: 'in any inbox', onPick: () => chooseAccount('') },
        ...emails.accounts.map(address => ({ text: `at ${address}`, onPick: () => chooseAccount(address) })),
      ];
  }
}

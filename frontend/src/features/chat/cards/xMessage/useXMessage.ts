import type { MessageTone, XMessage } from '@shared/xMessage.ts';
import { callBrok } from '@/lib/api.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useStore } from '@/lib/Store.ts';
import type { ChatAround } from '../../chat.ts';
import { keptStates } from '../shared/keptStates.ts';
import { dropSave, saveSoon } from '../shared/lateSaves.ts';
import { usePresses } from '../shared/usePresses.ts';

interface Writing {
  rev: number;
  typed: string | null;
  tone: MessageTone | null;
}

const writingOf = keptStates<Writing>({ rev: 0, typed: null, tone: null });

const wordsIn = ({ rev, text, status }: XMessage, { rev: typedRev, typed }: Writing) =>
  status === 'edit' && typedRev === rev && typed !== null ? typed : text;

export function useXMessage(message: XMessage, { bot, tools }: ChatAround) {
  const { id, rev, handle } = message;
  const writing = writingOf(id);
  const state = useStore(writing);
  const { press, isBusy } = usePresses(tools.note);
  const ask = (action: string, more: object = {}) =>
    callBrok(
      action,
      { agentId: bot.id, id, rev, text: wordsIn(message, writing.state), ...more },
      doneSchema,
    );

  function run(action: string, more?: object) {
    dropSave(id);
    return ask(action, more);
  }

  return {
    isBusy,
    isLocked: message.status !== 'edit' || isBusy('tone') || isBusy('send'),
    text: wordsIn(message, state),
    tone: isBusy('tone') ? state.tone : message.tone,
    write(typed: string) {
      writing.change({ rev, typed });
      saveSoon(id, () => ask('xm-edit'));
    },
    changeTone(tone: MessageTone | null) {
      writing.change({ tone });
      return press('tone', () => run('xm-tone', { tone }));
    },
    send: () => press('send', () => run('xm-send')),
    undo: () => press('undo', () => run('xm-undo')),
    turnOn: () =>
      press('on', async () => {
        await callBrok('x-on', { agentId: bot.id, on: true }, doneSchema);
        tools.changePosting(bot.id, { xOn: true });
      }),
    openComputer: tools.openComputer,
    openOnX: () => openOutside(`https://x.com/${handle}`),
  };
}

export type XMessageTools = ReturnType<typeof useXMessage>;

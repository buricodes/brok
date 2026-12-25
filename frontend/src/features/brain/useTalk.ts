import { useEffect, useEffectEvent, useRef } from 'react';
import type { BrainNode } from '@shared/brain.ts';
import { postToBrok } from '@/lib/api.ts';
import { listen, type Recorder } from '@/lib/sound/listen.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import type { TalkCard } from './cards.ts';

const NOTHING_HEARD = 'I did not catch anything. Click the Bot to try again.';
const NOT_SENT = 'That did not send. Try again in a moment.';

interface Talk {
  bot: BrainNode;
  recorder?: Recorder;
}
interface TalkListeners {
  onCard: (card: TalkCard | null) => void;
  onSent: (botId: string) => void;
}

const send = (botId: string, text: string) =>
  postToBrok(
    '/rpc/BotService/SendUserMessage',
    { agentId: botId, text, messageId: `m_${Date.now()}`, sentAtMs: Date.now() },
    doneSchema,
  );

export function useTalk({ onCard, onSent }: TalkListeners) {
  const talk = useRef<Talk | null>(null);

  function show(bot: BrainNode, words: string, stage: TalkCard['stage'] = 'over', level = 0) {
    onCard({ kind: 'talk', bot, words, stage, level });
  }
  function drop() {
    const dropped = talk.current;
    talk.current = null;
    dropped?.recorder?.cancel();
    return !!dropped;
  }
  const dropOnLeave = useEffectEvent(drop);
  useEffect(() => () => void dropOnLeave(), []);

  async function hear(current: Talk) {
    const { bot } = current;
    const heard = { words: bot.purpose ?? '', level: 0 };
    const change = (news: Partial<typeof heard>) => {
      Object.assign(heard, news);
      if (talk.current === current) show(bot, heard.words, 'listening', heard.level);
    };
    change({});
    current.recorder = await listen({
      agentId: bot.id,
      onText: ({ text }) => change({ words: text }),
      onLevel: level => change({ level }),
    });
    if (talk.current !== current) {
      current.recorder.cancel();
      return null;
    }
    return current.recorder.done;
  }

  async function begin(bot: BrainNode) {
    const current: Talk = { bot };
    talk.current = current;
    let said: string | null = '';
    let problem = '';
    try {
      said = await hear(current);
    } catch (reason) {
      problem = wordsOf(reason);
    }
    if (talk.current !== current) return;
    talk.current = null;
    if (said === null) return onCard(null);
    if (!said) return show(bot, problem || NOTHING_HEARD);
    show(bot, 'Sending…', 'sending');
    try {
      await send(bot.id, said);
      onSent(bot.id);
      show(bot, `“${said}”\n\n${bot.name} is on it.`);
    } catch {
      show(bot, NOT_SENT);
    }
  }

  return {
    isTalking: () => !!talk.current,
    finish: () => talk.current?.recorder?.stop(),
    cancel() {
      if (drop()) onCard(null);
    },
    talkTo(bot: BrainNode) {
      if (talk.current?.bot.id === bot.id && talk.current.recorder) return talk.current.recorder.stop();
      drop();
      void begin(bot);
    },
  };
}

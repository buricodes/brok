import { useState } from 'react';
import { wordsOf } from '@/lib/saving.ts';
import { boxIn, crewFace, focusOn, pickerFace, type Box, type Page } from './motion/find.ts';
import { bounce } from './motion/play.ts';
import type { TaskActionList } from './useTaskActions.ts';
import { newTask } from './view.ts';

const FIELD = '[data-new-task]';

interface NewTaskOptions {
  mainBot: string;
  refresh: () => Promise<void>;
  sendTask: TaskActionList['handOver'];
  onPicking: () => void;
  onNotice: (words: string) => void;
}

export function useNewTask(page: Page, options: NewTaskOptions) {
  const { mainBot, refresh, sendTask, onPicking, onNotice } = options;
  const [handedOver, setHandedOver] = useState<{ id: string; from: Box } | null>(null);

  function pickBot(botId: string) {
    const chosen = botId === mainBot ? null : botId;
    onPicking();
    newTask.chooseBot(chosen);
    if (!page.current) return;
    bounce(crewFace(page.current, botId), 26);
    bounce(pickerFace(page.current, botId), 13);
  }

  async function handOver(botId: string, text: string) {
    const root = page.current;
    if (!root) return;
    const start =
      crewFace(root, botId) ?? pickerFace(root, botId) ?? root.querySelector('[data-hand-over]') ?? root;
    const from = boxIn(root, start);
    newTask.stopTyping();
    try {
      const { id } = await sendTask(botId, text);
      setHandedOver({ id, from });
      newTask.clear();
      await refresh();
    } catch (problem) {
      onNotice(wordsOf(problem));
    }
  }

  return {
    handedOver,
    handOver,
    onLanded: () => setHandedOver(null),
    chooseBot: (botId: string) => {
      pickBot(botId);
      focusOn(page, FIELD);
    },
    giveJob: (text: string, botId: string) => {
      pickBot(botId);
      void newTask.typeOut(text).then(() => focusOn(page, FIELD));
    },
  };
}

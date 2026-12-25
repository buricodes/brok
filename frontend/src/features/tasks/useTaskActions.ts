import { useRef } from 'react';
import { z } from 'zod';
import { handedOverSchema, movedSchema, type Move, type Task, type TaskAnswer } from '@shared/tasks.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';
import { pressAnswer } from './motion/pressAnswer.ts';

export interface OutsideActions {
  onOpenChat: (botId: string) => unknown;
  onOpenComputer: (botId: string) => unknown;
  onNotice: (words: string) => void;
}
interface TaskActionsOptions extends OutsideActions {
  refresh: () => Promise<void>;
  closeTask: () => Promise<void>;
  onFinished: (id: string) => void;
  nameOf: (botId: string) => string;
}

const ignored = z.unknown();

export function useTaskActions(options: TaskActionsOptions) {
  const { refresh, closeTask, onFinished, nameOf, onOpenChat, onOpenComputer, onNotice } = options;
  const answering = useRef(new Set<string>());

  const attempt = (action: () => unknown) =>
    void Promise.resolve()
      .then(action)
      .catch((problem: unknown) => onNotice(wordsOf(problem)));

  async function move(what: Move, id: string, more = {}) {
    const answer = await callBrok('task-move', { do: what, id, ...more }, movedSchema);
    if (answer.text) onNotice(answer.text);
    await refresh();
    return answer;
  }

  async function remove(task: Task) {
    if (task.state !== 'done' && !window.confirm(`Remove “${task.name}” from your tasks?`)) return;
    await closeTask();
    await move('remove', task.id);
  }

  async function stopBot(botId: string) {
    await callBrok('interrupt', { agentId: botId }, ignored);
    void refresh();
  }

  async function sendAnswer(task: Task, { act, v }: TaskAnswer) {
    if (act === 'carry') return move('carry', task.id);
    if (act === 'approve') await callBrok('approve', { requestId: task.pid, resolution: v }, ignored);
    else await callBrok('widget', { agentId: task.agentId, entryId: task.pid, value: v }, ignored);
    await refresh();
    onNotice(`${nameOf(task.agentId)} is carrying on`);
  }

  async function answer(task: Task, chosen: TaskAnswer, pressed: Element) {
    if (answering.current.has(task.id)) return;
    if (chosen.act === 'chat') return onOpenChat(task.agentId);
    if (chosen.act === 'computer') return onOpenComputer(task.agentId);
    answering.current.add(task.id);
    const showAgain = await pressAnswer(pressed);
    try {
      await sendAnswer(task, chosen);
    } finally {
      showAgain();
      answering.current.delete(task.id);
    }
  }

  return {
    attempt,
    move: (what: Move, id: string) => attempt(() => move(what, id)),
    finish: (id: string) =>
      attempt(async () => {
        if ((await move('finish', id)).undo) onFinished(id);
      }),
    remove: (task: Task) => attempt(() => remove(task)),
    stopBot: (botId: string) => attempt(() => stopBot(botId)),
    answer: (task: Task, chosen: TaskAnswer, pressed: Element) =>
      attempt(() => answer(task, chosen, pressed)),
    openChat: (botId: string) => attempt(() => onOpenChat(botId)),
    openFile: (path: string) => attempt(() => callBrok('reveal', { path, open: true }, ignored)),
    tell: (id: string, text: string) => move('tell', id, { text }),
    handOver: (botId: string, text: string) =>
      callBrok('task-hand', { agentId: botId, text }, handedOverSchema),
  };
}
export type TaskActionList = ReturnType<typeof useTaskActions>;

export interface TaskActions extends TaskActionList {
  openTask: (id: string) => void;
  toggleTask: (id: string) => void;
  closeTask: () => Promise<void>;
  replyTo: (id: string) => void;
  giveJob: (text: string, botId: string) => void;
  chooseBot: (botId: string) => void;
  hopInCrew: (botId: string, height: number) => void;
}

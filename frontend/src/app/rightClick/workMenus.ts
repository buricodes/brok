import type { Routine } from '@shared/routines.ts';
import type { Watch } from '@shared/watches.ts';
import type { Move, Task } from '@shared/tasks.ts';
import { movedSchema } from '@shared/tasks.ts';
import type { MaybeItem } from '@/components/contextMenu/ContextMenus.ts';
import type { PageHandle } from '@/features/routines/index.ts';
import { callBrok } from '@/lib/api.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { openChat } from '../actions/chat.ts';
import { foldAway, unfold } from '../actions/foldAway.ts';
import { note } from '../state/note.ts';
import { routinesPage } from '../state/routinesPage.ts';
import { tasksPage } from '../state/tasks.ts';
import { deletes, send, type Menu } from './entries.tsx';

async function removeFrom(page: PageHandle, row: HTMLElement, remove: () => Promise<unknown>, said: string) {
  await remove();
  await foldAway(row);
  note(said);
  await page.reload();
  unfold(row);
}

const isRunning = ({ look }: Routine) => look.runs.at(-1)?.s === 'running';

export function routineMenu(row: HTMLElement): Menu | null {
  const page = routinesPage.opened();
  const routine = page?.routines.find(({ automationId }) => automationId === row.dataset.routineRow);
  if (!page || !routine) return null;
  const { name, enabled, agentId, automationId: id } = routine;
  const isBusy = isRunning(routine);
  const remove = () => removeFrom(page, row, () => send('routine-remove', { id }), 'Routine deleted');
  return {
    title: name,
    items: [
      {
        ...{ label: isBusy ? 'Running now' : 'Run now', icon: 'play', off: isBusy },
        run: () => page.runRoutine(routine),
      },
      {
        ...{ label: enabled ? 'Pause' : 'Start it', icon: enabled ? 'pause' : 'play' },
        run: () => page.pauseRoutine(routine),
      },
      { label: 'Open the chat', icon: 'chat', run: () => openChat(agentId) },
      deletes('Delete routine', remove),
    ],
  };
}

const removeWatch = (page: PageHandle, { id }: Watch, row: HTMLElement) =>
  removeFrom(page, row, () => send('watch-remove', { id }), 'Stopped watching');

export function watchMenu(row: HTMLElement): Menu | null {
  const page = routinesPage.opened();
  const watch = page?.watches.find(({ id }) => id === row.dataset.watchRow);
  if (!page || !watch) return null;
  const { name, on, busy, url } = watch;
  return {
    title: name,
    items: [
      { label: 'Look now', icon: 'search', off: !!busy, run: () => page.lookNow(watch) },
      {
        ...{ label: on ? 'Pause' : 'Start again', icon: on ? 'pause' : 'play' },
        run: () => page.pauseWatch(watch),
      },
      !!url && { label: 'Open the page', icon: 'open', run: () => openOutside(url) },
      deletes('Stop watching and delete', () => removeWatch(page, watch, row)),
    ],
  };
}

async function move(action: Move, id: string) {
  const { text } = await callBrok('task-move', { do: action, id }, movedSchema);
  if (text) note(text);
  await tasksPage.refresh();
}

function moveItem({ id, state, startedAt, live, picking }: Task): MaybeItem {
  if (live || picking) return null;
  if (state === 'next') return { label: 'Do this first', icon: 'play', run: () => move('first', id) };
  if (state === 'work') return { label: 'Stop', icon: 'stop', run: () => move('hold', id) };
  if (state !== 'held' && state !== 'open') return null;
  return { label: startedAt ? 'Carry on' : 'Start now', icon: 'play', run: () => move('carry', id) };
}

async function removeTask(id: string) {
  await tasksPage.controls()?.closeTask(id);
  await move('remove', id);
  note('Task deleted');
}

export function taskMenu(row: HTMLElement): Menu | null {
  const task = tasksPage.find(row.dataset.task);
  const page = tasksPage.controls();
  if (!task || !page) return null;
  const { id, name, state, live, agentId } = task;
  const finishItem: MaybeItem =
    state === 'done'
      ? { label: 'Open again', icon: 'fresh', run: () => move('reopen', id) }
      : { label: 'Mark as done', icon: 'tick', run: () => page.finish(id) };
  return {
    title: name,
    items: [
      { label: 'Open', icon: 'open', run: () => page.openTask(id) },
      moveItem(task),
      !live && finishItem,
      { label: 'Open the chat', icon: 'chat', run: () => openChat(agentId) },
      !live && deletes(state === 'work' ? 'Stop and delete' : 'Delete task', () => removeTask(id)),
    ],
  };
}

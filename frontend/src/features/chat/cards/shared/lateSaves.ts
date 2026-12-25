const AFTER_TYPING_MS = 500;

type Save = () => Promise<unknown>;

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const unsaved = new Map<string, Save>();
const running = new Map<string, Promise<unknown>>();

export function dropSave(name: string) {
  clearTimeout(timers.get(name));
  timers.delete(name);
  unsaved.delete(name);
  running.delete(name);
}

async function saveUnsaved(name: string) {
  const save = unsaved.get(name);
  if (!save) return;
  clearTimeout(timers.get(name));
  unsaved.delete(name);
  const saving = save();
  running.set(name, saving);
  try {
    await saving;
  } catch (problem) {
    const isStillWanted = running.get(name) === saving && !unsaved.has(name);
    if (isStillWanted) unsaved.set(name, save);
    throw problem;
  } finally {
    if (running.get(name) === saving) running.delete(name);
  }
}

export function saveSoon(name: string, save: Save) {
  clearTimeout(timers.get(name));
  unsaved.set(name, save);
  const run = () => void saveUnsaved(name).catch(() => undefined);
  timers.set(name, setTimeout(run, AFTER_TYPING_MS));
}

async function finishSaving(name: string) {
  await running.get(name)?.catch(() => undefined);
  await saveUnsaved(name);
}

export const saveNow = (names: string[]) => Promise.all(names.map(finishSaving));

import type { Bill } from '@shared/foundMail.ts';
import { callBrok } from '@/lib/api.ts';
import { saveFiles } from '@/lib/chatFiles.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useStore } from '@/lib/Store.ts';
import type { ChatAround } from '../../chat.ts';
import { keptStates } from '../shared/keptStates.ts';
import { usePresses } from '../shared/usePresses.ts';

const TICK_GAP_MS = 110;
const savedOf = keptStates<{ files: ReadonlySet<string> }>({ files: new Set() });
const aMoment = () => new Promise(resolve => setTimeout(resolve, TICK_GAP_MS));

export function useBills(rowId: string, list: Bill[], { bot, tools }: ChatAround) {
  const saved = savedOf(rowId);
  const { files: savedFiles } = useStore(saved);
  const { press, isBusy } = usePresses(tools.note);
  const files = list.flatMap(({ file }) => file ?? []);

  async function save(wanted: string[]) {
    const { missing } = await saveFiles(wanted);
    if (missing) throw new Error('A file is not on this computer any more. Ask for the bills again.');
    for (const file of wanted) {
      saved.change({ files: new Set([...saved.state.files, file]) });
      await aMoment();
    }
  }

  return {
    files,
    savedFiles,
    isBusy,
    saveOne: (file: string) => press(`save ${file}`, () => save([file])),
    saveAll: () => press('save', () => save(files.filter(file => !savedFiles.has(file)))),
    forward: () =>
      press('forward', () => callBrok('bills-forward', { agentId: bot.id, id: rowId }, doneSchema)),
  };
}
export type BillTools = ReturnType<typeof useBills>;

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  computerSchema,
  macSwitchesSchema,
  permissionsSchema,
  savedComputerSchema,
  type Computer,
  type MacSpeed,
  type MacSwitches,
} from '@shared/computer.ts';
import { callBrok, getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { wait } from '@/lib/wait.ts';

const COMPUTER = ['computer'];
const PERMISSIONS = ['permissions'];
const SWITCHES = ['mac-switches'];
const LOOK_AGAIN_MS = 4000;
const MAC_ANSWERS_MS = 1500;

type ComputerChange = { maxParallel: number } | { useChrome: boolean } | { macSpeed: MacSpeed };

export const useComputer = () =>
  useQuery({
    queryKey: COMPUTER,
    queryFn: () => getFromBrok('/brok/status', computerSchema),
    refetchInterval: ({ state }) => (state.data?.box.build === 'building' ? LOOK_AGAIN_MS : false),
  });

export const usePermissions = () =>
  useQuery({
    queryKey: PERMISSIONS,
    queryFn: () => getFromBrok('/brok/permissions', permissionsSchema),
    refetchInterval: LOOK_AGAIN_MS,
  });

export function useMacSwitches(onProblem: (message: string) => void) {
  const queries = useQueryClient();
  const { data } = useQuery({
    queryKey: SWITCHES,
    queryFn: () => callBrok('prefs', {}, macSwitchesSchema),
  });
  function change(next: Partial<MacSwitches>) {
    callBrok('prefs', next, macSwitchesSchema)
      .then(saved => queries.setQueryData<MacSwitches>(SWITCHES, saved))
      .catch(problem => onProblem(wordsOf(problem)));
  }
  return { switches: data, change };
}

export function useComputerChanges(onSaid: (message: string) => void) {
  const queries = useQueryClient();
  const showProblem = (problem: unknown) => onSaid(wordsOf(problem));
  const show = (change: (computer: Computer) => Computer) =>
    queries.setQueryData<Computer>(COMPUTER, computer => computer && change(computer));
  const reload = () => queries.invalidateQueries({ queryKey: COMPUTER });

  async function save(change: ComputerChange | { macRules: string }) {
    const saved = await postToBrok('/brok/config', change, savedComputerSchema);
    show(computer => ({ ...computer, ...saved }));
    return saved;
  }

  return {
    change: (change: ComputerChange) => void save(change).catch(showProblem),
    async saveRules(macRules: string) {
      const { mac } = await save({ macRules });
      onSaid('Rules saved');
      return mac.rules;
    },
    async allow(kind: string) {
      try {
        await postToBrok('/brok/permissions/open', { kind }, doneSchema);
        await wait(MAC_ANSWERS_MS);
        await queries.invalidateQueries({ queryKey: PERMISSIONS });
      } catch (problem) {
        showProblem(problem);
      }
    },
    giveComputers(boxes: boolean) {
      show(computer => ({ ...computer, box: { ...computer.box, enabled: boxes } }));
      postToBrok('/brok/config', { boxes }, doneSchema).then(reload).catch(showProblem);
    },
    chooseAwake(boxMax: number) {
      postToBrok('/brok/bots/set', { boxMax }, doneSchema).then(reload).catch(showProblem);
    },
    setUpComputers() {
      postToBrok('/brok/box-build', {}, doneSchema).then(reload).catch(showProblem);
    },
  };
}
export type ComputerChanges = ReturnType<typeof useComputerChanges>;

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Paid } from '@shared/usage.ts';
import { Switch } from '@/components/Switch.tsx';
import { SwitchShape } from '@/components/waiting/shapes.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { SettingRow } from '../SettingRow.tsx';
import { PAID, usePaid } from './useUsage.ts';

const TITLE = 'Tell me when a Bot uses far more than usual';

export function UnusualUseRow({ onProblem }: { onProblem: (message: string) => void }) {
  const queries = useQueryClient();
  const { data: paid } = usePaid();
  const { mutate: change } = useMutation({
    mutationFn: (on: boolean) => callBrok('spike', { on }, doneSchema),
    onMutate: on => queries.setQueryData<Paid>(PAID, last => last && { ...last, spike: on }),
    onError: problem => onProblem(problem.message),
  });
  return (
    <SettingRow title={TITLE} note="Over $5 in a day and three times its average">
      {paid ? <Switch label={TITLE} isOn={!!paid.spike} onChange={change} /> : <SwitchShape />}
    </SettingRow>
  );
}

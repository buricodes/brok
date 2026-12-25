import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { savingsSchema } from '@shared/savings.ts';
import { callBrok } from '@/lib/api.ts';

const SAVINGS = ['savings'];
const PRESS = ['savings', 'press'];
export type SavingsAction =
  'save-try' | 'save-use' | 'save-undo' | 'save-leave' | 'save-daily' | 'save-daily-undo' | 'save-fresh';
interface Press {
  action: SavingsAction;
  id: string;
}

export function useSavings() {
  const queries = useQueryClient();
  const { data: savings, error } = useQuery({
    queryKey: SAVINGS,
    queryFn: () => callBrok('savings', {}, savingsSchema),
  });
  const press = useMutation({
    mutationKey: PRESS,
    mutationFn: ({ action, id }: Press) => callBrok(action, { id }, savingsSchema),
    onSuccess: next => queries.setQueryData(SAVINGS, next),
  });
  return {
    savings,
    problem: error?.message,
    fault: press.error?.message,
    busyId: press.isPending ? press.variables.id : null,
    act: (action: SavingsAction, id: string) => {
      if (!queries.isMutating({ mutationKey: PRESS })) press.mutate({ action, id });
    },
  };
}

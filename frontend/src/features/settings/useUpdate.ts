import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { updateStateSchema } from '@shared/update.ts';
import { getFromBrok, postToBrok } from '@/lib/api.ts';

const UPDATE = ['update'];
const CHECK = ['update', 'check'];

interface UseUpdateOptions {
  onChecked: () => Promise<void>;
  onProblem: (message: string) => void;
}

export function useUpdate({ onChecked, onProblem }: UseUpdateOptions) {
  const queries = useQueryClient();
  const { data: update, isError } = useQuery({
    queryKey: UPDATE,
    queryFn: () => getFromBrok('/brok/update', updateStateSchema),
  });
  const { mutate: check } = useMutation({
    mutationKey: CHECK,
    mutationFn: async () => {
      await postToBrok('/brok/update/check', {}, updateStateSchema);
      await onChecked();
    },
    onError: problem => onProblem(problem.message),
    onSettled: () => void queries.invalidateQueries({ queryKey: UPDATE }),
  });
  const isChecking = useIsMutating({ mutationKey: CHECK }) > 0;
  return { update, isLost: isError || !!update?.error, check, isChecking };
}

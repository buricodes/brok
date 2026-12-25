import { useState } from 'react';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addedRuleSchema, rulesSchema, type Rule, type RuleLevel, type Rules } from '@shared/rules.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';

const RULES = ['rules'];
const ADD = ['rules', 'add'];
const NEW_MS = 1800;
const NEXT_LEVEL: Record<RuleLevel, RuleLevel> = { free: 'ask', ask: 'never', never: 'free' };

export function useRules(onProblem: (message: string) => void) {
  const queries = useQueryClient();
  const { data, error } = useQuery({
    queryKey: RULES,
    queryFn: () => callBrok('rules', {}, rulesSchema),
  });
  const [removed, setRemoved] = useState<Rule | null>(null);
  const [newest, setNewest] = useState('');
  const [fault, setFault] = useState('');

  const show = ({ rules }: Rules) => queries.setQueryData<Rules>(RULES, { rules });
  const showProblem = (problem: unknown) => onProblem(wordsOf(problem));
  const setLevel = (id: string, level: RuleLevel) =>
    callBrok('rule-set', { id, level }, rulesSchema).then(changed => {
      setFault('');
      show(changed);
    });

  const { mutateAsync: add } = useMutation({
    mutationKey: ADD,
    mutationFn: (text: string) => callBrok('rule-add', { text }, addedRuleSchema),
    onMutate: () => setFault(''),
    onSuccess: added => {
      setNewest(added.id);
      setTimeout(() => setNewest(''), NEW_MS);
      show(added);
    },
    onError: problem => setFault(problem.message),
  });

  return {
    rules: data?.rules,
    problem: error?.message,
    removed,
    newest,
    fault,
    add,
    isAdding: useIsMutating({ mutationKey: ADD }) > 0,
    async turn({ id, level }: Rule) {
      const next = NEXT_LEVEL[level];
      await setLevel(id, next)
        .catch(async problem => {
          if (next === 'free') await setLevel(id, 'ask');
          throw problem;
        })
        .catch(showProblem);
    },
    remove(rule: Rule) {
      callBrok('rule-remove', { id: rule.id }, rulesSchema)
        .then(left => {
          show(left);
          setRemoved(rule);
        })
        .catch(showProblem);
    },
    bringBack({ id }: Rule) {
      callBrok('rule-back', { id }, rulesSchema)
        .then(all => {
          show(all);
          setRemoved(null);
        })
        .catch(showProblem);
    },
  };
}

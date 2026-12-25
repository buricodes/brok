import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { appRulesSchema, type AppRules, type Rule } from '@shared/apps.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

let lastChange = Promise.resolve();

export function useAppRules(id: string) {
  const queries = useQueryClient();
  const key = ['app-rules', id];
  const { data: rules, error } = useQuery({
    queryKey: key,
    queryFn: () => callBrok('app-rules', { id }, appRulesSchema),
    gcTime: 0,
  });
  const [refusal, setRefusal] = useState('');

  const show = (botId: string, change: Record<string, Rule>) =>
    queries.setQueryData<AppRules>(
      key,
      last => last && { ...last, rules: { ...last.rules, [botId]: { ...last.rules[botId], ...change } } },
    );

  function setRule(botId: string, tools: string[], rule: Rule) {
    const before = rules?.rules[botId] ?? {};
    show(botId, Object.fromEntries(tools.map(tool => [tool, rule])));
    setRefusal('');
    lastChange = lastChange
      .then(async () => void (await callBrok('app-rule', { id, bot: botId, tools, rule }, doneSchema)))
      .catch((problem: unknown) => {
        show(botId, before);
        setRefusal(wordsOf(problem));
      });
  }

  return { rules, problem: refusal || error?.message, setRule };
}

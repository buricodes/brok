import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { aboutYouSchema, type AboutLine } from '@shared/aboutYou.ts';
import { callBrok } from '@/lib/api.ts';
import { counted } from '@/lib/counted.ts';
import { wordsOf } from '@/lib/saving.ts';

const aboutQuery = queryOptions({
  queryKey: ['about-you'],
  queryFn: () => callBrok('about-you', {}, aboutYouSchema),
});

interface Change {
  action: string;
  input?: object;
}

export function useAbout(onSaid: (words: string) => void) {
  const queries = useQueryClient();
  const { data, error } = useQuery(aboutQuery);
  const { mutateAsync, isPending } = useMutation({
    scope: { id: 'about-you' },
    mutationFn: ({ action, input = {} }: Change) => callBrok(action, input, aboutYouSchema),
    onSuccess: answer => queries.setQueryData(aboutQuery.queryKey, answer),
    onError: problem => onSaid(wordsOf(problem)),
  });
  const change = (action: string, input?: object) => mutateAsync({ action, input }).catch(() => undefined);

  return {
    about: data,
    problem: error && wordsOf(error),
    isPending,
    write: ({ id }: AboutLine, words: Partial<Pick<AboutLine, 'label' | 'value'>>) =>
      change('about-write', { id, ...words }),
    allow: ({ id }: AboutLine, bot: string, isAllowed: boolean) =>
      change('about-allow', { id, bot, isAllowed }),
    remove: ({ id }: AboutLine) => change('about-remove', { id }),
    add: () => change('about-add'),
    async takeFromContacts() {
      const answer = await change('about-contacts');
      if (!answer) return;
      const { added = 0 } = answer;
      onSaid(added ? `${counted(added, 'line', 'lines')} taken from Contacts` : 'Nothing new in Contacts');
    },
  };
}
export type About = ReturnType<typeof useAbout>;

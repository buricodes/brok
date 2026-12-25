import { memory, save } from './repository.ts';
import { today } from './time.ts';
import type { IdeaChoice } from './ideaTypes.ts';

const titleOf = (id: string) =>
  Object.values(memory().summaries)
    .flatMap(summary => summary.ideas || [])
    .find(idea => idea.id === id)?.title || '';

const CHOICES: Record<string, (title: string) => IdeaChoice | null> = {
  try: title => ({ state: 'trying', since: today(), title }),
  dismiss: title => ({ state: 'dismissed', at: Date.now(), title }),
  keep: title => ({ state: 'kept', at: Date.now(), title }),
  undo: () => null,
};

export function chooseIdea(id: string, action: string): IdeaChoice | null {
  const { ideas } = memory();
  const choose = Object.hasOwn(CHOICES, action) ? CHOICES[action] : undefined;
  if (!choose) throw new Error('Unknown action');
  const choice = choose(titleOf(id));
  if (choice) ideas[id] = choice;
  else delete ideas[id];
  save();
  return choice;
}

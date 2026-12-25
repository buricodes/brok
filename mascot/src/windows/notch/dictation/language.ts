import { z } from 'zod';
import { wait } from '@/lib/wait.ts';
import { mac } from '../bridge.ts';
import { notch } from '../state/NotchStore.ts';
import { enter, rest } from '../state/phase.ts';
import { ask } from '../state/post.ts';

const LONGEST_ASK_MS = 1500;
const SHOWN_MS = { done: 1600, refused: 2600 };

const switchSchema = z.object({
  switched: z.boolean().nullish(),
  done: z.boolean().nullish(),
  language: z.string().nullish(),
  message: z.string().default(''),
});
type LanguageSwitch = z.infer<typeof switchSchema>;

export function takeLanguage(language?: string | null) {
  const { news } = notch.state;
  if ((news.language ?? '') === (language ?? '')) return;
  notch.change({ news: { ...news, language } });
  mac().setLanguage(language ?? '');
}

export async function askedForLanguage(said: string) {
  const request = { said, translating: notch.state.translation.on };
  const signal = AbortSignal.timeout(LONGEST_ASK_MS);
  const answer = await ask('/brok/dictation-language', request, switchSchema, { signal }).catch(() => null);
  return answer?.switched ? answer : null;
}

export async function showLanguage({ language, done, message }: LanguageSwitch) {
  takeLanguage(language);
  if (done && !language && notch.state.translation.on) mac().setTranslate(false);
  enter('thinking', message, { heard: null, isFinished: !!done });
  await wait(done ? SHOWN_MS.done : SHOWN_MS.refused);
  notch.change({ isFinished: false });
  rest();
}

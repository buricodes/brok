import type { Reminder } from '@shared/handyCards.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { momentInWords } from '@/lib/times.ts';
import { useNow } from '@/lib/useNow.ts';
import type { ChatTools } from '../../chat.ts';
import { CardButton } from './CardButton.tsx';
import { CardLink } from './CardLink.tsx';
import { usePresses } from './usePresses.ts';

const MINUTE_MS = 60_000;

interface ReminderButtonProps {
  reminder: Reminder;
  action: 'weather-remind' | 'plan-remind';
  input: { agentId: string; id: string; place?: number };
  tools: ChatTools;
  label: string;
  isQuiet?: boolean;
}

export function ReminderButton({ reminder, action, input, tools, label, isQuiet }: ReminderButtonProps) {
  const now = useNow(MINUTE_MS);
  const { press, isBusy } = usePresses(tools.note);
  const { at, routine } = reminder;
  const time = new Date(at).getTime();
  if (time <= now) return null;
  const change = () => callBrok(action, { ...input, isWanted: !routine }, doneSchema);
  const Look = isQuiet ? CardLink : CardButton;
  return (
    <Look
      aria-pressed={!!routine}
      title={routine ? 'Press again to forget it' : undefined}
      disabled={isBusy('remind')}
      onClick={() => void press('remind', change)}
    >
      {routine ? `I remind you ${whenInWords(time)}` : label}
    </Look>
  );
}

const whenInWords = (time: number) => {
  const words = momentInWords(time);
  return /^\d\d:/.test(words) ? `at ${words}` : words;
};

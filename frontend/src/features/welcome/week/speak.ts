import { listen } from '@/lib/sound/listen.ts';
import { wordsOf } from '@/lib/saving.ts';
import type { Desk } from '../desk/Desk.ts';
import { LONGEST_TEXT } from './actions.ts';

export async function speak(desk: Desk) {
  if (desk.recorder) return desk.recorder.stop();
  const before = desk.now.week.text.trim();
  const write = (said: string) =>
    desk.changeWeek({
      text: [before, said].filter(Boolean).join(' ').slice(0, LONGEST_TEXT),
      note: '',
    });
  try {
    const recorder = await listen({
      onText: ({ text }) => desk.isAt('week') && write(text),
    });
    if (!desk.isAt('week')) return recorder.cancel();
    desk.recorder = recorder;
    desk.change({ isListening: true });
    const said = await recorder.done;
    if (said && desk.isAt('week')) write(said);
  } catch (problem) {
    desk.outside.onSaid(wordsOf(problem));
  } finally {
    desk.recorder = null;
    desk.hold({ isListening: false });
    if (desk.isAt('week')) desk.draw();
  }
}

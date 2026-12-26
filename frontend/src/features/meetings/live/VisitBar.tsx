import type { MeetingVisit } from '@shared/meetings.ts';
import { BotFace } from '@/components/BotFace.tsx';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { visitInWords } from '../home/seatWords.ts';
import { useTools } from '../tools.ts';
import { useJob } from '../useJob.ts';

const WAYS = [
  { value: 'listens', label: 'Brok only listens' },
  { value: 'answers', label: 'Brok may answer' },
];

export function VisitBar({ visit }: { visit: MeetingVisit }) {
  const { bots, mainBot, keeper } = useTools();
  const { run } = useJob();
  const { state, mayAnswer } = visit;
  const lead = bots.find(({ id }) => id === mainBot);
  function allow(isOn: boolean) {
    keeper.change({ visit: { ...visit, mayAnswer: isOn } });
    void run(() => callBrok('meet-may-answer', { isOn }, doneSchema));
  }
  return (
    <div className="flex flex-wrap items-center gap-x-14 gap-y-8 border-b border-rule px-28 py-10">
      {lead && <BotFace bot={lead} mainBot={mainBot} size={30} />}
      <div className="min-w-200 flex-1">
        <b role="status" className="block font-semibold">
          {visitInWords(state, mayAnswer)}
        </b>
        <span className="text-detail text-dim">
          {mayAnswer
            ? 'It answers in the chat when someone says its name'
            : 'It says hello once, then only listens'}
        </span>
      </div>
      <SegmentedControl
        label="What Brok may do in the call"
        options={WAYS}
        value={mayAnswer ? 'answers' : 'listens'}
        onChange={way => allow(way === 'answers')}
      />
      <WordButton
        className="text-action text-problem"
        disabled={state === 'leaving'}
        onClick={() => run(() => callBrok('meet-send-out', {}, doneSchema))}
      >
        {state === 'leaving' ? 'Leaving…' : 'Send Brok out'}
      </WordButton>
    </div>
  );
}

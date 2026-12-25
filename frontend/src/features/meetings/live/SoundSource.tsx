import type { LiveMeeting } from '@shared/meetings.ts';
import { Dot } from '@/components/Dot.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useTools } from '../tools.ts';
import { useJob } from '../useJob.ts';

const WORDS = {
  mic: { name: 'Your microphone', deaf: 'Microphone is blocked' },
  call: { name: 'Sound of the call', deaf: 'Cannot hear the call' },
};

interface SoundSourceProps {
  source: keyof typeof WORDS;
  live: LiveMeeting;
}

export function SoundSource({ source, live }: SoundSourceProps) {
  const { keeper, onOpenSettings } = useTools();
  const { run } = useJob();
  const isDeaf = live.hears[source] === false;
  const isOn = live[source];

  function press() {
    if (isDeaf) return onOpenSettings('mac');
    keeper.change({ [source]: !isOn });
    void run(() => callBrok('meet-set', { [source]: !isOn }, doneSchema));
  }
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={press}
      className="inline-flex h-34 max-w-320 flex-none items-center gap-8 rounded-field bg-field px-12 text-start text-detail shadow-pill transition-[scale] duration-150 ease-out hover:bg-pill-hover active:scale-96"
    >
      <Dot tone={isDeaf ? 'tight' : isOn ? 'good' : 'off'} />
      {isDeaf ? WORDS[source].deaf : WORDS[source].name}
    </button>
  );
}

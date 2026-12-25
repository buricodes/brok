import type { WritingStyle } from '@shared/voice.ts';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { Switch } from '@/components/Switch.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { useDictation } from './useVoices.ts';

const STYLES: { value: WritingStyle; label: string }[] = [
  { value: 'very casual', label: 'As I text' },
  { value: 'casual', label: 'Casual' },
  { value: 'formal', label: 'Formal' },
];
const STYLE_NOTES: Record<WritingStyle, string> = {
  'very casual': 'lowercase, flowing, few full stops',
  casual: 'Relaxed, with normal capitals',
  formal: 'Full sentences, for documents',
};
const SWITCHES = [
  { name: 'polish', title: 'Clean up with AI', note: 'Removes filler words and fixes names' },
  { name: 'sounds', title: 'Sounds', note: 'Small cues when Brok listens or finishes' },
] as const;

export function DictationSection({ onProblem }: { onProblem: (message: string) => void }) {
  const { dictation, change } = useDictation(onProblem);
  if (!dictation) return null;
  const { messages, email } = dictation.styles;
  return (
    <SettingsSection title="Dictation">
      <SettingRow title="Writing style" note={STYLE_NOTES[messages]}>
        <SegmentedControl
          label="Writing style"
          options={STYLES}
          value={messages}
          onChange={style => void change({ styles: { messages: style, other: style } })}
        />
      </SettingRow>
      <SettingRow title="In email" note={STYLE_NOTES[email]}>
        <SegmentedControl
          label="Writing style in email"
          options={STYLES}
          value={email}
          onChange={style => void change({ styles: { email: style } })}
        />
      </SettingRow>
      {SWITCHES.map(({ name, title, note }) => (
        <SettingRow key={name} title={title} note={note}>
          <Switch label={title} isOn={dictation[name]} onChange={isOn => void change({ [name]: isOn })} />
        </SettingRow>
      ))}
    </SettingsSection>
  );
}

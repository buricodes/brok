import { Button } from '@/components/Button.tsx';
import { TextBox } from '@/components/TextBox.tsx';
import { wordsOf } from '@/lib/saving.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingsSection } from '../SettingsSection.tsx';
import { ButtonLine } from './ButtonLine.tsx';
import { JobButton } from './JobButton.tsx';
import { useImport, type Say } from './useBackups.ts';

const QUESTION =
  'List every fact you know about me from our past conversations and your memory: my work, projects, preferences, habits, people in my life, and how I like answers. One short fact per line, as a bullet list, no commentary.';

export function MoveIn({ onSaid }: { onSaid: Say }) {
  const [answer, setAnswer] = useKeptState('backup.answer', '');
  const addMemories = useImport(onSaid, () => setAnswer(''));

  async function copyQuestion() {
    try {
      await navigator.clipboard.writeText(QUESTION);
      onSaid('Copied');
    } catch (problem) {
      onSaid(wordsOf(problem));
    }
  }

  return (
    <SettingsSection
      title="Move in from ChatGPT or Claude"
      description="Ask it this question, then paste the answer. Brok keeps each line as a memory."
    >
      <pre className="mt-12 mb-0 rounded-row bg-popover px-14 py-12 font-mono text-code wrap-anywhere whitespace-pre-wrap select-text">
        {QUESTION}
      </pre>
      <ButtonLine>
        <Button onClick={copyQuestion}>Copy question</Button>
      </ButtonLine>
      <div className="mt-12">
        <TextBox
          rows={4}
          aria-label="The answer"
          placeholder="Paste the answer here"
          value={answer}
          onChange={event => setAnswer(event.target.value)}
        />
      </div>
      <ButtonLine>
        <JobButton
          job="import"
          label="Add to memories"
          busyLabel="Adding…"
          onClick={() => addMemories(answer.trim())}
        />
      </ButtonLine>
    </SettingsSection>
  );
}

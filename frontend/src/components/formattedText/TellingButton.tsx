import { wordsOf } from '@/lib/saving.ts';
import { useWindowActions } from '@/lib/windowActions.ts';
import { SmallButton } from './SmallButton.tsx';
import { useToldWords } from './useToldWords.ts';

interface TellingButtonProps {
  children: string;
  done: string;
  onPress: () => Promise<unknown>;
}

export function TellingButton({ children, done, onPress }: TellingButtonProps) {
  const { note } = useWindowActions();
  const { tell, marks } = useToldWords(children);

  async function press() {
    try {
      await onPress();
      tell(done);
    } catch (problem) {
      note(wordsOf(problem) || 'That did not work');
    }
  }

  return <SmallButton onClick={() => void press()} {...marks} />;
}

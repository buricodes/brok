import type { FileChange } from '@shared/askCards.ts';
import { SoftButton, type SoftButtonProps } from '@/components/SoftButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useChatTools } from '../../chatTools.ts';
import { AskButtons } from '../AskCard.tsx';
import { CarefulButton } from '../CarefulButton.tsx';
import { useAnswer } from '../useAnswer.ts';
import { kindInWords } from './changeWords.ts';

const LONGEST_QUOTE = 300;

interface ChangeButtonsProps {
  change: FileChange;
  rowId: string;
  botId: string;
}

export function ChangeButtons({ change, rowId, botId }: ChangeButtonsProps) {
  const { quote } = useChatTools();
  const { sending, answer } = useAnswer();
  const { status, file, name, why, risky } = change;
  const kind = kindInWords(change.kind);
  const isSaving = status === 'saving';

  const reply = (act: string) =>
    answer(act, () => callBrok('gfile-reply', { id: rowId, act, agentId: botId }, doneSchema));
  const open = () => answer('open', () => callBrok('gfiles-open', { id: file }, doneSchema));
  async function edit() {
    if (await reply('edit'))
      quote(`The change to ${name}`, why || 'The change you wanted to make', LONGEST_QUOTE);
  }
  const buttonFor = (act: string): SoftButtonProps => ({ disabled: isSaving || sending === act });

  if (status === 'ask' || isSaving)
    return (
      <AskButtons key={status}>
        <CarefulButton look="primary" {...buttonFor('go')} onClick={() => reply('go')}>
          {`Put it in the ${kind}`}
        </CarefulButton>
        {!risky && (
          <CarefulButton {...buttonFor('always')} onClick={() => reply('always')}>
            Always for this file
          </CarefulButton>
        )}
        <SoftButton look="ghost" {...buttonFor('edit')} onClick={edit}>
          Change something
        </SoftButton>
        <SoftButton look="ghost" {...buttonFor('no')} onClick={() => reply('no')}>
          Not now
        </SoftButton>
      </AskButtons>
    );
  if (status !== 'done' && status !== 'unsure') return null;
  return (
    <AskButtons key="over">
      <SoftButton {...buttonFor('open')} onClick={open}>{`Open the ${kind}`}</SoftButton>
      {change.undo && (
        <SoftButton look="ghost" {...buttonFor('undo')} onClick={() => reply('undo')}>
          Undo
        </SoftButton>
      )}
    </AskButtons>
  );
}

import type { Approval } from '@shared/approval.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { ChatBot } from '../../chat.ts';
import { useAnswer } from '../useAnswer.ts';
import { QuietButton } from './QuietButton.tsx';
import { ruleInWords } from './ruleOffer.ts';

const LINE = 'mt-12 flex animate-lift-row flex-wrap items-center gap-x-6 gap-y-2 wrap-anywhere *:min-w-0';

interface KeptRuleProps {
  approval: Approval;
  bot: ChatBot;
  rowId: string;
}

export function KeptRule({ approval: { rule, ruleGone }, bot, rowId }: KeptRuleProps) {
  const { sending, answer } = useAnswer();
  const drop = () =>
    answer('drop', () => callBrok('rule-drop', { agentId: bot.id, entryId: rowId }, doneSchema));
  if (rule)
    return (
      <div key="kept" className={LINE}>
        <span role="status">{`Rule kept. ${ruleInWords(rule)}`}</span>
        <QuietButton disabled={!!sending} onClick={drop}>
          Undo
        </QuietButton>
      </div>
    );
  if (!ruleGone) return null;
  return (
    <div key="gone" className={LINE}>
      <span role="status">{`Rule removed. ${bot.name} asks you again.`}</span>
    </div>
  );
}

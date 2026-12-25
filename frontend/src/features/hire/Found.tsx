import { SoftButton } from '@/components/SoftButton.tsx';
import { HelperRow, Line, type RowActs } from './HelperRow.tsx';
import type { Hire } from './useHire.ts';

const BROK = { id: 'brok', name: 'Brok', shape: 'teardrop', color: 'magenta' };
const ASK_MORE =
  'What would you hand over first, and how often does it come up? Then I can make a Bot for exactly that.';

interface FoundProps {
  hire: Hire;
  acts: RowActs;
  onTalkItOver: () => void;
}

export function Found({ hire: { found, isThinking }, acts, onTalkItOver }: FoundProps) {
  if (isThinking)
    return (
      <Line
        key="busy"
        bot={BROK}
        isNews
        title="Let me think who could do that"
        text="This takes a few seconds."
        faceClassName="motion-safe:animate-helper-bob"
      />
    );
  if (!found) return null;
  if (!found.bots.length)
    return (
      <Line key="ask" bot={BROK} title="Tell me a little more" text={found.ask || ASK_MORE}>
        <SoftButton className="whitespace-nowrap" onClick={onTalkItOver}>
          Talk it over
        </SoftButton>
      </Line>
    );
  return found.bots.map(bot =>
    bot.agentId ? (
      <Line
        key={bot.id}
        bot={bot}
        title={`${acts.nameOf(bot.agentId) || bot.name} can do that`}
        text={`Already on your team. ${bot.what}`}
      >
        <SoftButton className="whitespace-nowrap" onClick={() => acts.onOpenChat(bot.agentId)}>
          Open chat
        </SoftButton>
      </Line>
    ) : (
      <HelperRow
        key={bot.id}
        bot={bot}
        title={`${bot.name}: ${bot.purpose}`}
        text={`${bot.what}${bot.mail ? ' Needs your email.' : ''}`}
        acts={acts}
      />
    ),
  );
}

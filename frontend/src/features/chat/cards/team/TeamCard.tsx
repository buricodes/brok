import type { TeamPart, TeamWork } from '@shared/postedCards.ts';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema } from '@/lib/saving.ts';
import { botIn, type ChatAround } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { usePresses } from '../shared/usePresses.ts';
import { PartLine } from './PartLine.tsx';
import { PlacePart } from './PlacePart.tsx';
import { SumPart } from './SumPart.tsx';
import { isReady, mayGoAhead, planInWords, waitInWords } from './teamWords.ts';
import { People, WrittenWords } from './WordsPart.tsx';

export function TeamCard({ row, around }: CardProps) {
  const team = row.b.message?.team;
  if (!team?.parts.length) return null;
  const place = team.parts.find(({ kind }) => kind === 'place');
  const others = team.parts.filter(part => part !== place);
  return (
    <FoundFrame>
      <h3 className="unseen">{team.title}</h3>
      <div className={cn('grid gap-x-32 gap-y-20', place && '@team:grid-cols-team')}>
        {place && <PlacePart part={place} around={around} />}
        <div className="grid content-start gap-18">
          {others.map((part, order) => (
            <OtherPart key={order} {...{ part, team, around }} />
          ))}
        </div>
      </div>
      <TeamActions rowId={row.id} {...{ team, around }} />
    </FoundFrame>
  );
}

interface OtherPartProps {
  part: TeamPart;
  team: TeamWork;
  around: ChatAround;
}

const OtherPart = ({ part, team, around }: OtherPartProps) => (
  <div>
    <PartLine part={part} around={around} />
    {part.kind === 'sum' ? (
      <SumPart amount={part.amount ?? 0} team={team} />
    ) : (
      <>
        <WrittenWords text={part.words ?? part.title ?? ''} />
        <People names={part.people ?? []} />
      </>
    )}
  </div>
);

function TeamActions({ rowId, team, around }: { rowId: string; team: TeamWork; around: ChatAround }) {
  const { bot, tools } = around;
  const { press, isBusy } = usePresses(tools.note);
  const { button, isAsked } = team;
  const go = () =>
    press('ask', async () => {
      if (!button) return;
      await callBrok('team-ask', { agentId: bot.id, id: rowId }, doneSchema);
      tools.ask(button.words);
    });
  const waiting = isReady(team) ? '' : waitInWords(team, id => botIn(around, id).name);
  return (
    <div className="mt-14 flex min-h-32 flex-wrap items-center gap-8">
      {button && !isAsked && (
        <CardButton look="primary" disabled={!!waiting || isBusy('ask')} onClick={() => void go()}>
          {waiting || button.label}
        </CardButton>
      )}
      {button && !isAsked && waiting && mayGoAhead(team) && (
        <CardLink disabled={isBusy('ask')} onClick={() => void go()}>
          Go ahead without it
        </CardLink>
      )}
      {!button && waiting && <span className="text-small text-dim">{waiting}</span>}
      {!isAsked && (
        <CardLink onClick={() => tools.quote(bot.name, planInWords(team))}>Change something</CardLink>
      )}
    </div>
  );
}

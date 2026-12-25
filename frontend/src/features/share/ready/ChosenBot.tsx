import type { ReactNode } from 'react';
import type { ReadyBot } from '@shared/botFile.ts';
import { AppLogo } from '@/components/AppLogo.tsx';
import { Face } from '@/components/Face.tsx';
import { Icon } from '@/components/Icon.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { Buttons } from '../ShareScreen.tsx';
import type { useReadyBots } from './useReadyBots.ts';

const LOGO = 15;

interface ChosenBotProps {
  bot: ReadyBot;
  ready: Omit<ReturnType<typeof useReadyBots>, 'list'>;
  nameOf: (botId: string) => string | undefined;
  onSayHello: (botId: string) => void;
}

function noteOf({ name, routines }: ReadyBot, nameOnTeam: string | undefined) {
  if (nameOnTeam)
    return `${nameOnTeam || name} is on your team.${routines ? ' Its routine is paused until you start it.' : ''}`;
  return routines
    ? 'Its routine arrives paused, so it does nothing before you say so.'
    : 'It does nothing before you ask.';
}

export function ChosenBot({ bot, ready, nameOf, onSayHello }: ChosenBotProps) {
  const { id, name } = bot;
  const { added, isAdding, add, undo } = ready;
  const teamId = added[id] || (nameOf(bot.have) ? bot.have : '');
  return (
    <div aria-live="polite" className="static top-0 self-start pt-8 broad:sticky">
      <AboutBot key={id} bot={bot} />
      <Buttons>
        {teamId ? (
          <SoftButton look="primary" onClick={() => onSayHello(teamId)}>{`Say hello to ${name}`}</SoftButton>
        ) : (
          <SoftButton look="primary" disabled={isAdding} onClick={() => add(id)}>
            {isAdding ? 'Adding' : `Add ${name}`}
          </SoftButton>
        )}
        {added[id] && (
          <WordButton className="text-muted" onClick={() => undo(id)}>
            Undo
          </WordButton>
        )}
      </Buttons>
      <p className="m-0 mt-10 text-note text-pretty text-text-soft motion-safe:animate-chosen-in">
        {noteOf(bot, teamId && (nameOf(teamId) || name))}
      </p>
    </div>
  );
}

function AboutBot({ bot }: { bot: ReadyBot }) {
  return (
    <div>
      <div className="size-96 motion-safe:animate-say-hi broad:size-132">
        <Face bot={{ ...bot, id: `bs${bot.id}` }} mainBot="" className="*:scale-114" />
      </div>
      <h2 className="m-0 mt-18 text-title font-semibold tracking-title text-pretty wrap-anywhere motion-safe:animate-chosen-in">
        {bot.name}
      </h2>
      <p className="m-0 mt-4 text-pretty text-text-soft motion-safe:animate-chosen-in">{bot.what}</p>
      <dl className="m-0 mt-18 motion-safe:animate-chosen-in">
        <Term>First, it will</Term>
        <dd className="m-0 mt-2 text-pretty">{bot.first}</dd>
        <Term>Works with</Term>
        <dd className="m-0 mt-5 flex flex-wrap gap-x-16 gap-y-6 text-pretty">
          {bot.apps.map(({ icon, name }) => (
            <span key={name} className="inline-flex items-center gap-7">
              {icon === 'mail' || icon === 'calendar' ? (
                <Icon name={icon} className="size-16" />
              ) : (
                <AppLogo kind={icon} name={name} size={LOGO} />
              )}
              {name}
            </span>
          ))}
        </dd>
      </dl>
    </div>
  );
}

const Term = ({ children }: { children: ReactNode }) => (
  <dt className="mt-12 text-note text-axis">{children}</dt>
);

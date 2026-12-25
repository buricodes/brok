import { useEffect, useRef, useState } from 'react';
import type { App, AppRules } from '@shared/apps.ts';
import { TextButton } from '@/components/TextButton.tsx';
import { AppMark } from '@/components/AppMark.tsx';
import type { TeamMember } from '@/lib/team.ts';
import { BotPicker } from './BotPicker.tsx';
import { RuleGroup } from './RuleGroup.tsx';
import { sumUp } from './stops.ts';
import { useAppRules } from './useAppRules.ts';

interface AppRulesViewProps {
  id: string;
  app: App | undefined;
  team: TeamMember[];
  mainBot: string;
  onBack: () => void;
}

export function AppRulesView({ id, app, team, mainBot, onBack }: AppRulesViewProps) {
  const [chosenBot, setChosenBot] = useState('');
  const { rules, problem, setRule } = useAppRules(id);
  const name = app?.full || app?.name || 'This app';
  const bots = (rules?.bots ?? []).flatMap(botId => team.find(bot => bot.id === botId) ?? []);
  const bot = bots.find(one => one.id === chosenBot) ?? bots[0];
  return (
    <div className="[--stop:88px] max-[701px]:[--stop:58px]">
      <Heading kind={app?.kind ?? id} name={name} logoName={app?.name ?? name} onBack={onBack} />
      {!rules && !problem && (
        <p className="shimmer mt-22 animate-shimmer text-pretty">{`Asking ${name} what it can do`}</p>
      )}
      {!rules && problem && <Refusal className="mt-22" message={problem} />}
      {rules && !bot && (
        <p className="mt-22 text-pretty text-dim">
          {`No Bot may use ${name} yet. Go back and click a face to let one in.`}
        </p>
      )}
      {rules && bot && (
        <>
          <BotPicker bots={bots} mainBot={mainBot} chosen={bot.id} onChoose={setChosenBot} />
          <p role="status" className="mt-6 text-note text-pretty wrap-anywhere text-dim">
            {sumUp(rules, bot)}
          </p>
          {problem && <Refusal message={problem} />}
          {[true, false].map(reads => (
            <RuleGroup
              key={String(reads)}
              title={reads ? 'Looks' : 'Changes something'}
              tools={rules.tools.filter(tool => tool.reads === reads)}
              rules={rules.rules[bot.id] ?? {}}
              bot={bot}
              mainBot={mainBot}
              onChange={(tools, rule) => setRule(bot.id, tools, rule)}
            />
          ))}
          <HowItWorks name={name} bot={bot} rules={rules} />
        </>
      )}
    </div>
  );
}

const Refusal = ({ message, className = '' }: { message: string; className?: string }) => (
  <p role="alert" className={`text-pretty text-problem ${className}`}>
    {message}
  </p>
);

function HowItWorks({ name, bot, rules }: { name: string; bot: TeamMember; rules: AppRules }) {
  return (
    <p className="mt-20 text-note leading-19 text-pretty text-dim">
      Click a dot to move the Bot there, or a word above to move the whole group.
      <br />
      {rules.full.includes(bot.id)
        ? `${bot.name} is set to never ask in Bots, so anything you have not set here starts on Always.`
        : `Anything new that ${name} adds later starts on Ask me.`}
    </p>
  );
}

interface HeadingProps {
  kind: string;
  name: string;
  logoName: string;
  onBack: () => void;
}

function Heading({ kind, name, logoName, onBack }: HeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.closest('[data-settings-page]')?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <TextButton onClick={onBack} className="-ms-4 gap-7">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m15 5-7 7 7 7" />
        </svg>
        Apps
      </TextButton>
      <div className="mt-12 flex items-center gap-14 pe-36">
        <AppMark kind={kind} name={logoName} size={34} className="h-44 w-auto" />
        <div>
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-title font-semibold tracking-title wrap-anywhere outline-none"
          >
            {name}
          </h2>
          <p className="text-pretty text-dim">What your Bots may do there without asking you.</p>
        </div>
      </div>
    </>
  );
}

import type { ReactNode } from 'react';
import type { Models } from '@shared/models.ts';
import type { Week } from '@shared/usage.ts';
import { cn } from '@/lib/cn.ts';
import { makerLogo } from '@/lib/logos/makers.ts';
import { useWeek } from '../useUsageData.ts';

const NAMED_KEYS = 2;

const dayAndTime = (at: number) =>
  new Date(at).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' });

function planSource(hasClaude: boolean, week: Week['weekly'] | undefined) {
  if (!hasClaude) return { state: 'Not connected', note: 'Install Claude Code to use a plan' };
  return {
    state: week ? `${100 - week.percent}% of the week left` : 'Ready',
    note: 'Through Claude Code on this computer',
  };
}

function localState({ ollama, found }: Models) {
  const models = [...found, ...(ollama.running ? ollama.models : [])];
  const ready = models.filter(model => model.ready).length;
  if (!ollama.running && !ready) return 'Not running';
  return `${ready} ${ready === 1 ? 'model' : 'models'} ready`;
}

export function Sources({ models }: { models: Models }) {
  const week = useWeek().data?.weekly;
  const plan = planSource(models.claude, week);
  const services = models.keys.map(key => key.name).slice(0, NAMED_KEYS);
  return (
    <div className="mt-22 grid border-y border-rule roomy:grid-cols-3">
      <Source
        name="Claude plan"
        logo="Claude"
        state={plan.state}
        note={week?.resetAt ? `Back to full ${dayAndTime(week.resetAt)}` : plan.note}
      />
      <Source
        name="API keys"
        logo="Anthropic"
        state={services.join(', ') || 'None yet'}
        note="You pay each service for what you use"
        isOneLine
      />
      <Source
        name={models.found.length ? 'This computer' : 'This computer, with Ollama'}
        logo="Ollama"
        state={localState(models)}
        note="Free, private, works offline"
      />
    </div>
  );
}

interface SourceProps {
  name: string;
  logo: string;
  state: ReactNode;
  note: ReactNode;
  isOneLine?: boolean;
}

export function Source({ name, logo, state, note, isOneLine }: SourceProps) {
  return (
    <div className="min-w-0 border-rule py-12 roomy:border-s roomy:px-20 roomy:py-16 roomy:first:border-s-0 roomy:first:ps-0">
      <span className="flex items-center gap-7 text-action leading-20 text-muted">
        <img src={makerLogo(logo)} width="15" height="15" alt="" />
        {name}
      </span>
      <b
        className={cn(
          'mt-6 block text-heading font-semibold tracking-source',
          isOneLine ? 'truncate' : 'tabular-nums',
        )}
      >
        {state}
      </b>
      <small className="text-action leading-20 text-dim">{note}</small>
    </div>
  );
}

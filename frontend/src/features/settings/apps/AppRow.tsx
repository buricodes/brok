import type { App } from '@shared/apps.ts';
import { cn } from '@/lib/cn.ts';
import { AppMark, type MarkState } from '@/components/AppMark.tsx';
import { AppRowActions } from './AppRowActions.tsx';
import { AppRowTitle } from './AppRowTitle.tsx';
import { BotFaces } from './BotFaces.tsx';
import { RenameForm } from './RenameForm.tsx';
import { whoMayUse, type TeamMember } from '@/lib/team.ts';

export type RowState = 'in' | 'out' | 'waiting' | 'arrived';

export interface AppRowActs {
  onAsk: (id: string) => void;
  onKeep: () => void;
  onAddAnother: (id: string) => void;
  onStartRename: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onOpenRules: (id: string) => void;
  onOpenAgain: (id: string) => void;
  onCancel: (id: string) => void;
  onConnect: (id: string, row: HTMLElement) => void;
  onDisconnect: (id: string, row: HTMLElement) => void;
  onLetIn: (app: App, botId: string) => void;
  onWiden: (id: string) => void;
}

export interface AppRowsProps {
  team: TeamMember[];
  mainBot: string;
  arrived: string[];
  asked: string;
  renaming: string;
  startedRenaming: string;
  wide: Record<string, boolean>;
  acts: AppRowActs;
}

interface AppRowProps extends AppRowsProps {
  app: App;
  isInGroup?: boolean;
}

const MARKS: Record<RowState, MarkState> = {
  in: 'still',
  out: 'out',
  waiting: 'waiting',
  arrived: 'arrived',
};

function stateOf(app: App, arrived: string[]): RowState {
  if (arrived.includes(app.id)) return 'arrived';
  if (app.wait) return 'waiting';
  return app.state === 'out' ? 'out' : 'in';
}

function noteOf(app: App, state: RowState, team: TeamMember[]) {
  if (app.wait) return 'Finish in your browser';
  if (state === 'arrived') return 'Connected';
  if (app.fault) return app.fault;
  return state === 'out' ? 'Signed out' : whoMayUse(team, app.bots);
}

export function AppRow({ app, isInGroup = false, ...rows }: AppRowProps) {
  const { team, mainBot, arrived, asked, renaming, startedRenaming, wide, acts } = rows;
  const state = stateOf(app, arrived);
  const isAsked = asked === app.id;
  const isBusy = state === 'waiting' || state === 'arrived';
  return (
    <div
      data-glide={`app-${app.id}`}
      data-app={app.id}
      data-app-name={app.state === 'in' ? app.name : undefined}
      className={cn(
        'relative flex animate-app-enter items-center gap-14 py-6',
        isInGroup ? 'min-h-58' : 'min-h-68 border-b border-hairline',
        isBusy ? 'flex-nowrap' : 'flex-wrap',
        state === 'arrived' &&
          'before:passing-light before:animate-passing-light before:pointer-events-none before:absolute before:inset-x-[-12px] before:inset-y-0 before:rounded-row',
      )}
    >
      {!isInGroup && <AppMark kind={app.kind} name={app.name} size={28} state={MARKS[state]} />}
      {renaming === app.id ? (
        <RenameForm
          app={app}
          startsSelected={startedRenaming === app.id}
          onSave={name => acts.onRename(app.id, name)}
        />
      ) : (
        <AppRowTitle
          app={app}
          title={isInGroup ? app.label || 'New account' : app.name}
          note={noteOf(app, state, team)}
          isWaiting={app.wait}
          isWarning={!!app.fault || state === 'out'}
          onOpenRules={state === 'in' && !isAsked ? () => acts.onOpenRules(app.id) : undefined}
        />
      )}
      {state === 'in' && !isAsked ? (
        <BotFaces
          team={team}
          mainBot={mainBot}
          chosen={app.bots}
          appName={app.name}
          isWide={wide[app.id]}
          onToggle={botId => acts.onLetIn(app, botId)}
          onWiden={() => acts.onWiden(app.id)}
        />
      ) : (
        <AppRowActions app={app} state={state} isAsked={isAsked} isInGroup={isInGroup} acts={acts} />
      )}
      {!isBusy && !isAsked && <MoreButton name={app.name} onClick={() => acts.onAsk(app.id)} />}
    </div>
  );
}

function MoreButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={`More for ${name}`}
      onClick={onClick}
      className="dots-motion -ms-6 grid size-36 flex-none place-items-center rounded-field text-more hover:bg-chip hover:text-brightest active:scale-96"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="5" cy="12" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="19" cy="12" r="1.8" />
      </svg>
    </button>
  );
}

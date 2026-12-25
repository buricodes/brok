import type { MouseEvent, PropsWithChildren } from 'react';
import type { App } from '@shared/apps.ts';
import { Button } from '@/components/Button.tsx';
import type { AppRowActs, RowState } from './AppRow.tsx';

interface AppRowActionsProps {
  app: App;
  state: RowState;
  isAsked: boolean;
  isInGroup: boolean;
  acts: AppRowActs;
}

const rowOf = (event: MouseEvent) => event.currentTarget.closest<HTMLElement>('[data-glide]');

export function AppRowActions({ app, state, isAsked, isInGroup, acts }: AppRowActionsProps) {
  const { id, name, label, full } = app;
  if (app.wait)
    return (
      <Actions key="waiting">
        <Button onClick={() => acts.onOpenAgain(id)}>Open it again</Button>
        <Button look="quiet" onClick={() => acts.onCancel(id)}>
          Cancel
        </Button>
      </Actions>
    );
  if (isAsked)
    return (
      <Actions key="asked">
        {!isInGroup && !id.startsWith('own-') && (
          <Button aria-label={`Add another ${name} account`} onClick={() => acts.onAddAnother(id)}>
            Add another account
          </Button>
        )}
        {isInGroup && (
          <Button aria-label={`Rename ${label}`} onClick={() => acts.onStartRename(id)}>
            Rename
          </Button>
        )}
        <Button onClick={acts.onKeep}>Keep it</Button>
        <Button
          look="danger"
          aria-label={`Disconnect ${full || name}`}
          onClick={event => {
            const row = rowOf(event);
            if (row) acts.onDisconnect(id, row);
          }}
        >
          Disconnect
        </Button>
      </Actions>
    );
  if (state !== 'out') return null;
  return (
    <Actions key="out">
      <Button
        look="primary"
        aria-label={`Sign in to ${name} again`}
        onClick={event => {
          const row = rowOf(event);
          if (row) acts.onConnect(id, row);
        }}
      >
        Sign in again
      </Button>
    </Actions>
  );
}

const Actions = ({ children }: PropsWithChildren) => (
  <div className="flex flex-none animate-side-in items-center gap-8">{children}</div>
);

import type { App } from '@shared/apps.ts';
import { Button } from '@/components/Button.tsx';
import { AppMark } from '@/components/AppMark.tsx';
import { AppRow, type AppRowsProps } from './AppRow.tsx';
import { ListHeading } from './ListHeading.tsx';

export const NothingConnected = () => (
  <p className="mt-14 max-w-[56ch] text-pretty text-dim">
    Connect the apps you already use. You sign in on each app’s own page, and Brok never sees your password.
  </p>
);

export function ConnectedApps({ apps, ...rows }: AppRowsProps & { apps: App[] }) {
  if (!apps.length) return <NothingConnected />;
  const kinds = [...new Set(apps.map(app => app.kind))];
  return (
    <section>
      <ListHeading title="Connected">
        <span className="text-action leading-20 text-dim">Click a face to let that Bot in</span>
      </ListHeading>
      <div>
        {kinds.map(kind => {
          const accounts = apps.filter(app => app.kind === kind);
          const [first] = accounts;
          if (!first) return null;
          return accounts.length > 1 ? (
            <AppGroup key={`group-${kind}`} first={first} apps={accounts} {...rows} />
          ) : (
            <AppRow key={first.id} app={first} {...rows} />
          );
        })}
      </div>
    </section>
  );
}

function AppGroup({ first, apps, ...rows }: AppRowsProps & { first: App; apps: App[] }) {
  const { kind, name } = first;
  return (
    <div className="border-b border-hairline pb-6">
      <div className="flex min-h-60 items-center gap-14">
        <AppMark kind={kind} name={name} size={28} />
        <b className="min-w-0 flex-1 text-control font-semibold">{name}</b>
        {!apps.some(app => app.wait) && (
          <Button aria-label={`Add another ${name} account`} onClick={() => rows.acts.onAddAnother(kind)}>
            Add another account
          </Button>
        )}
      </div>
      <div className="ps-54">
        {apps
          .toSorted((a, b) => a.at - b.at)
          .map(app => (
            <AppRow key={app.id} app={app} isInGroup {...rows} />
          ))}
      </div>
    </div>
  );
}

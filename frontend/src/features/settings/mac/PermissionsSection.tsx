import type { Permissions } from '@shared/computer.ts';
import { Button } from '@/components/Button.tsx';
import { Dot } from '@/components/Dot.tsx';
import { ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';

const PERMISSIONS = [
  { kind: 'accessibility', title: 'Accessibility', note: 'Types for you and uses apps' },
  {
    kind: 'screen',
    title: 'Screen recording',
    note: 'Sees your screen when you ask, and hears the sound of a call',
  },
  { kind: 'microphone', title: 'Microphone', note: 'Hears you and your meetings' },
  { kind: 'calendar', title: 'Calendars', note: 'Meetings in Your day and Meeting notes' },
  { kind: 'reminders', title: 'Reminders', note: 'Reads and adds your reminders' },
  { kind: 'contacts', title: 'Contacts', note: 'Finds who to message or email' },
  { kind: 'disk', title: 'Full disk access', note: 'Reads Apple Mail and Messages when you ask' },
];
const ALLOWED = ['granted', 'writeOnly'];
const NEVER_ASKED = ['notDetermined', 'not-determined'];

interface PermissionsSectionProps {
  permissions: Permissions | undefined;
  problem: string | undefined;
  onAllow: (kind: string) => void;
}

export function PermissionsSection({ permissions, problem, onAllow }: PermissionsSectionProps) {
  return (
    <SettingsSection title="Permissions" description="Each one is only used for the job next to it.">
      {!permissions && problem ? (
        <p className="mt-10 max-w-section text-detail text-pretty text-dim">{problem}</p>
      ) : (
        PERMISSIONS.map(({ kind, title, note }, row) => (
          <SettingRow key={kind} title={title} note={note}>
            {permissions ? (
              <Permission title={title} state={permissions[kind] ?? ''} onAllow={() => onAllow(kind)} />
            ) : (
              <ShapeRow row={row}>
                <Words sizes={[8, 46]} />
              </ShapeRow>
            )}
          </SettingRow>
        ))
      )}
    </SettingsSection>
  );
}

interface PermissionProps {
  title: string;
  state: string;
  onAllow: () => void;
}

function Permission({ title, state, onAllow }: PermissionProps) {
  if (ALLOWED.includes(state))
    return (
      <span className="flex items-center gap-7 text-detail">
        <Dot />
        Allowed
      </span>
    );
  const isNew = NEVER_ASKED.includes(state);
  return (
    <Button aria-label={`${isNew ? 'Allow' : 'Open settings for'} ${title}`} onClick={onAllow}>
      {isNew ? 'Allow' : 'Open settings'}
    </Button>
  );
}

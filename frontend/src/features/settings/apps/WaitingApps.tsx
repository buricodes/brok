import { AppMark } from '@/components/AppMark.tsx';
import {
  ButtonShape,
  FieldShape,
  RoundShape,
  ShapeRow,
  SquareShape,
  Words,
} from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { NothingConnected } from './ConnectedApps.tsx';
import { ListHeading } from './ListHeading.tsx';
import { TEAM_KEYS } from './team/TeamKeys.tsx';

const APPS = [
  ['notion', 'Notion'],
  ['linear', 'Linear'],
  ['stripe', 'Stripe'],
  ['zapier', 'Zapier'],
  ['jira', 'Jira'],
  ['canva', 'Canva'],
  ['todoist', 'Todoist'],
  ['airtable', 'Airtable'],
] as const;

export const WaitingApps = ({ connected }: { connected: number }) => (
  <Waiting what="your apps">
    {connected ? <ConnectedShapes rows={connected} /> : <NothingConnected />}
    <ListHeading title="Add an app">
      <FieldShape words="Find an app" className="w-200" />
    </ListHeading>
    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-48 max-[901px]:grid-cols-[minmax(0,1fr)]">
      {APPS.map(([kind, name], row) => (
        <ShapeRow key={kind} row={row}>
          <div className="flex min-h-58 items-center gap-14 border-b border-hairline py-6">
            <AppMark kind={kind} name={name} size={24} />
            <b className="min-w-0 flex-1 text-option font-strong">{name}</b>
            <ButtonShape width={76} />
          </div>
        </ShapeRow>
      ))}
    </div>
    <div className="mt-14 flex gap-8">
      <ButtonShape width={95} />
      <ButtonShape width={94} />
    </div>
    <div className="mt-34">
      <SettingRow title="Your own servers" note={<Words sizes={[24, 34, 28, 40]} />}>
        <ButtonShape width={60} />
      </SettingRow>
    </div>
    <SettingsSection {...TEAM_KEYS}>
      <SettingRow title="Team key" note={<Words sizes={[42, 30, 24, 52]} />}>
        <ButtonShape width={67} />
      </SettingRow>
    </SettingsSection>
  </Waiting>
);

const ConnectedShapes = ({ rows }: { rows: number }) => (
  <>
    <ListHeading title="Connected">
      <span className="text-action leading-20 text-dim">Click a face to let that Bot in</span>
    </ListHeading>
    {Array.from({ length: rows }, (_, row) => (
      <ShapeRow key={row} row={row}>
        <div className="flex min-h-68 items-center gap-14 border-b border-hairline py-6">
          <SquareShape size={28} className="mx-6" />
          <div className="min-w-0 flex-1">
            <div className="text-control">
              <Words look="title" sizes={[56]} />
            </div>
            <div className="text-note">
              <Words sizes={[30, 24, 34]} />
            </div>
          </div>
          <RoundShape size={28} />
          <RoundShape size={28} />
        </div>
      </ShapeRow>
    ))}
  </>
);

import type { NamedBot, OwnServer } from '@shared/plugins.ts';
import { Button } from '@/components/Button.tsx';
import { Switch } from '@/components/Switch.tsx';
import { SettingRow } from '../../SettingRow.tsx';
import type { PluginChanges } from '../usePlugins.ts';

interface ServerRowProps {
  server: OwnServer;
  bots: NamedBot[];
  isAsked: boolean;
  changes: PluginChanges;
  onRemove: () => void;
}

export function ServerRow({ server, bots, isAsked, changes, onRemove }: ServerRowProps) {
  const { name, target, enabled } = server;
  const onlyBot = server.bots.length === 1 ? server.bots[0] : '';
  return (
    <SettingRow
      title={name}
      note={target}
      isNoteOneLine
      picture={
        <div className="grid size-34 flex-none place-items-center rounded-field bg-logo text-control font-mark text-brightest shadow-logo">
          {name.charAt(0).toUpperCase()}
        </div>
      }
    >
      <select
        aria-label={`Who can use ${name}`}
        value={onlyBot}
        onChange={({ target: { value } }) => changes.chooseBots(name, value ? [value] : [])}
        className="select-arrow pe-30 h-34 min-w-0 rounded-field border-0 bg-field ps-11 py-0 text-option text-text shadow-field outline-none focus:shadow-field-focus"
      >
        <option value="">Every Bot</option>
        {bots.map(bot => (
          <option key={bot.id} value={bot.id}>
            {`Only ${bot.name}`}
          </option>
        ))}
      </select>
      <Button look={isAsked ? 'danger' : 'quiet'} onClick={onRemove}>
        {isAsked ? `Remove ${name}` : 'Remove'}
      </Button>
      <Switch label={`Use ${name}`} isOn={enabled} onChange={isOn => changes.useServer(name, isOn)} />
    </SettingRow>
  );
}

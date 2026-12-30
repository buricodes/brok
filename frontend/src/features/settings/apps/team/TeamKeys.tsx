import type { Plugins } from '@shared/plugins.ts';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { wordsOf } from '@/lib/saving.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import { useFocusAfterSwap } from '@/lib/useFocusAfterSwap.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingRow } from '../../SettingRow.tsx';
import { SettingsSection } from '../../SettingsSection.tsx';
import type { PluginChanges } from '../usePlugins.ts';
import { CodeBlock } from './CodeBlock.tsx';
import { howToUse } from './howToUse.ts';

export const TEAM_KEYS = {
  title: 'Talk to your team from other apps',
  description:
    'Scripts, Shortcuts, Claude Desktop or Cursor can message your Bots. It all stays on this computer.',
};

export interface ShownKey {
  owner: string;
  key: string;
}

interface TeamKeysProps {
  plugins: Plugins;
  changes: PluginChanges;
  shownKey: ShownKey | undefined;
  onShowKey: (key: ShownKey | undefined) => void;
  onSaid: (message: string) => void;
}

export function TeamKeys({ plugins, changes, shownKey, onShowKey, onSaid }: TeamKeysProps) {
  const [showsBots, setShowsBots] = useKeptState('apps.bot-keys', false);
  const [showsHow, setShowsHow] = useKeptState('apps.how-to-use', false);
  const { pressed, press } = useSecondPress();
  const { keys, bots } = plugins;

  async function show(owner: string, request: Promise<string | undefined>) {
    const key = await request;
    if (key) onShowKey({ owner, key });
  }
  async function removeTeamKey() {
    if (await changes.removeTeamKey()) onShowKey(undefined);
  }

  return (
    <SettingsSection {...TEAM_KEYS}>
      <SettingRow
        title="Team key"
        note={
          keys.team
            ? 'Reaches every Bot. Saved for the brok command and other assistants.'
            : 'Reaches every Bot. Create one to use the brok command.'
        }
      >
        <KeyButtons
          hasKey={keys.team}
          sureLabel={pressed && 'Remove team key'}
          onCreate={() => void show('Team', changes.newTeamKey())}
          onRemove={() => press('team', () => void removeTeamKey())}
        />
      </SettingRow>
      <Fold isOpen={!!shownKey}>{shownKey && <NewKey shown={shownKey} onSaid={onSaid} />}</Fold>
      <SettingRow title="Keys for one Bot" note="Reaches only that Bot">
        <ShowButton isOpen={showsBots} onChange={setShowsBots} />
      </SettingRow>
      <Fold isOpen={showsBots}>
        {bots.map(({ id, name }) => {
          const hasKey = keys.bots.includes(id);
          return (
            <SettingRow key={id} title={name} note={hasKey ? 'Has its own key' : 'No key of its own'}>
              <KeyButtons
                hasKey={hasKey}
                onCreate={() => void show(name, changes.newBotKey(id))}
                onRemove={() => changes.removeBotKey(id)}
              />
            </SettingRow>
          );
        })}
      </Fold>
      <SettingRow title="How to use it" note="Commands to copy">
        <ShowButton isOpen={showsHow} onChange={setShowsHow} />
      </SettingRow>
      <Fold isOpen={showsHow}>
        <CodeBlock>{howToUse(plugins)}</CodeBlock>
      </Fold>
    </SettingsSection>
  );
}

interface KeyButtonsProps {
  hasKey: boolean;
  sureLabel?: string;
  onCreate: () => void;
  onRemove: () => void;
}

function KeyButtons({ hasKey, sureLabel, onCreate, onRemove }: KeyButtonsProps) {
  const { ref, onClick: rememberPress } = useFocusAfterSwap(hasKey);
  return (
    <div ref={ref} className="contents" onClickCapture={rememberPress}>
      {hasKey && (
        <Button look={sureLabel ? 'danger' : 'quiet'} onClick={onRemove}>
          {sureLabel || 'Remove'}
        </Button>
      )}
      <Button onClick={onCreate}>{hasKey ? 'Replace' : 'Create'}</Button>
    </div>
  );
}

function ShowButton({ isOpen, onChange }: { isOpen: boolean; onChange: (isOpen: boolean) => void }) {
  return (
    <Button aria-expanded={isOpen} onClick={() => onChange(!isOpen)}>
      {isOpen ? 'Close' : 'Show'}
    </Button>
  );
}

interface NewKeyProps {
  shown: ShownKey;
  onSaid: (message: string) => void;
}

function NewKey({ shown: { owner, key }, onSaid }: NewKeyProps) {
  function copy() {
    navigator.clipboard.writeText(key).then(
      () => onSaid('Copied'),
      (problem: unknown) => onSaid(wordsOf(problem)),
    );
  }
  return (
    <div className="grid gap-6 py-10">
      <span>{`${owner} key. Copy it now, it is not shown again.`}</span>
      <CodeBlock>{key}</CodeBlock>
      <div>
        <Button onClick={copy}>Copy key</Button>
      </div>
    </div>
  );
}

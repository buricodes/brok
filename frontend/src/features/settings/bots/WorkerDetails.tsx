import type { BotSettings } from '@shared/bots.ts';
import { Button } from '@/components/Button.tsx';
import { TextField } from '@/components/TextField.tsx';
import { savedOrTyped } from '@/lib/saving.ts';
import { BotLine } from './BotLine.tsx';
import { ChoiceLine } from './ChoiceLine.tsx';
import { LOGINS } from './choices.ts';
import { SpendingLimit } from './SpendingLimit.tsx';
import type { BotActions } from './useBots.ts';

interface WorkerDetailsProps {
  bot: BotSettings;
  actions: BotActions;
  onSaid: (message: string) => void;
}

export function WorkerDetails({ bot, actions, onSaid }: WorkerDetailsProps) {
  async function saveBlockedTools(blockedTools: string) {
    const saved = await actions.saveTyped(bot.id, { blockedTools }, 'Saved');
    return saved ? saved.blockedTools.join(', ') : blockedTools;
  }
  return (
    <>
      <ChoiceLine
        title="Website logins"
        note="Shared means it is signed in wherever your other Bots are"
        label="Website logins"
        options={LOGINS}
        value={bot.logins}
        onChange={logins => actions.choose(bot.id, { logins })}
      />
      <SpendingLimit bot={bot} actions={actions} onSaid={onSaid} />
      <BotLine title="Tools it may not use" note="Such as Bash, WebSearch or mcp__server">
        <TextField
          label="Blocked tools"
          value={bot.blockedTools.join(', ')}
          placeholder="None"
          onSave={typed => savedOrTyped(typed, () => saveBlockedTools(typed), onSaid)}
          className="w-260"
        />
      </BotLine>
      <BotLine title={bot.paused ? 'Paused' : 'Working'} note="A paused Bot stops now, and its routines wait">
        <Button onClick={() => actions.pause(bot.id, !bot.paused)}>{bot.paused ? 'Resume' : 'Pause'}</Button>
      </BotLine>
    </>
  );
}

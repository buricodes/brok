import type { BotSettings } from '@shared/bots.ts';
import { TextArea } from '@/components/TextArea.tsx';
import { savedOrTyped } from '@/lib/saving.ts';
import type { BotActions } from './useBots.ts';

const LONGEST = 1200;

interface ReachRulesProps {
  bot: BotSettings;
  actions: BotActions;
  onSaid: (message: string) => void;
}

export function ReachRules({ bot, actions, onSaid }: ReachRulesProps) {
  async function save(reach: string) {
    await actions.saveTyped(bot.id, { reach }, 'Saved');
    return reach;
  }
  return (
    <label className="grid gap-6">
      When it messages you first
      <TextArea
        label={`When ${bot.name} messages you first`}
        value={bot.reach}
        rows={2}
        maxLength={LONGEST}
        placeholder="For example: only posts over 50 likes, at most twice a day"
        onSave={typed => savedOrTyped(typed, () => save(typed), onSaid)}
      />
    </label>
  );
}

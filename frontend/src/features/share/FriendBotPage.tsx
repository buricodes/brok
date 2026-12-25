import { useState } from 'react';
import type { OpenedBot } from '@shared/botFile.ts';
import { addedBotSchema } from '@shared/helpers.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';
import { BotPackage } from './BotPackage.tsx';
import { ComesWith } from './ComesWith.tsx';
import { Buttons, Column, ShareScreen, TwoColumns } from './ShareScreen.tsx';
import { Warning } from './Warning.tsx';

const LONGEST_ON_BUTTON = 24;

interface FriendBotPageProps {
  opened: OpenedBot;
  onTeamChanged: () => Promise<unknown>;
  onSayHello: (botId: string) => Promise<unknown>;
  onLeave: () => void;
  onSaid: (message: string) => void;
}

export function FriendBotPage({ opened, onTeamChanged, onSayHello, onLeave, onSaid }: FriendBotPageProps) {
  const [isAdding, setIsAdding] = useState(false);
  const { key, bot, as: name } = opened;
  const trick = bot.odd[0];

  async function add() {
    setIsAdding(true);
    try {
      const { id } = await callBrok('bot-add', { key }, addedBotSchema);
      await onTeamChanged();
      await onSayHello(id);
    } catch (problem) {
      onSaid(wordsOf(problem));
    }
    setIsAdding(false);
  }

  return (
    <ShareScreen title="A friend sent you a Bot" note="Have a look before you add it.">
      <TwoColumns>
        <BotPackage look={{ ...bot, id: 'bsgot' }} purpose={bot.purpose} />
        <Column>
          {trick && (
            <Warning title="Part of this Bot tries to get around the rules">
              <p className="m-0 mt-4 text-pretty wrap-anywhere">{`In ${trick.where}: “${trick.hit}”`}</p>
              <p className="m-0 mt-4 text-pretty wrap-anywhere">
                Only add it if you trust the person who made it.
              </p>
            </Warning>
          )}
          <ComesWith file={bot} />
          <Buttons>
            <SoftButton look={trick ? 'soft' : 'primary'} disabled={isAdding} onClick={() => void add()}>
              {isAdding
                ? 'Adding'
                : name.length > LONGEST_ON_BUTTON
                  ? 'Add to my team'
                  : `Add ${name} to my team`}
            </SoftButton>
            <WordButton className="text-muted" onClick={onLeave}>
              Not now
            </WordButton>
          </Buttons>
          {name !== bot.name && (
            <p className="m-0 mt-10 text-note text-pretty text-text-soft">
              {`You already have a ${bot.name}, so this one is called ${name}.`}
            </p>
          )}
        </Column>
      </TwoColumns>
    </ShareScreen>
  );
}

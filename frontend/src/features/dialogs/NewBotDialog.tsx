import { useState } from 'react';
import { botMadeSchema } from '@shared/dialogs.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';
import { BotDialog, QuietButton } from './BotDialog.tsx';
import { firstLook } from './looks.ts';

interface NewBotDialogProps {
  onMade: (botId: string) => void;
  onProblem: (problem: string) => void;
  onReadyBots: () => void;
  onNewRoom: () => void;
  onClose: () => void;
}

export function NewBotDialog({ onMade, onProblem, onReadyBots, onNewRoom, onClose }: NewBotDialogProps) {
  const [name, setName] = useState('');
  const [look, setLook] = useState(firstLook);
  const [isBusy, setIsBusy] = useState(false);

  async function create() {
    setIsBusy(true);
    try {
      const { agent } = await callBrok('bot-create', { name: name.trim(), ...look }, botMadeSchema);
      onMade(agent.id);
    } catch (problem) {
      onProblem(wordsOf(problem));
      setIsBusy(false);
    }
  }

  return (
    <BotDialog
      heading="Create New Bot"
      confirm="Create"
      faceName="newbot"
      isNew
      name={name}
      look={look}
      isBusy={isBusy}
      onName={setName}
      onLook={setLook}
      onConfirm={() => void create()}
      onClose={onClose}
    >
      <QuietButton onClick={onReadyBots}>Ready made Bots</QuietButton>
      <QuietButton onClick={onNewRoom}>New group room</QuietButton>
    </BotDialog>
  );
}

import type { MeetingPromise } from '@shared/meetings.ts';
import { givenSchema } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { callBrok } from '@/lib/api.ts';
import { useTools } from './tools.ts';
import { useJob } from './useJob.ts';

interface GiveButtonProps {
  meetingId: string;
  promise: MeetingPromise;
  size?: 'regular' | 'line';
  onGiven: () => Promise<unknown>;
}

export function GiveButton({ meetingId, promise, size, onGiven }: GiveButtonProps) {
  const { bots, chooseBot, onOpenBot, onNotice } = useTools();
  const { run } = useJob();
  const bot = bots.find(({ id }) => id === (promise.given || promise.bot));

  const give = (botId?: string) =>
    run(async () => {
      const task = { id: meetingId, todo: promise.id, botId };
      const given = await callBrok('meet-give', task, givenSchema);
      onNotice(`${given.bot} is on it and will show you first`);
      await onGiven();
    });

  if (!bot)
    return (
      <Button look="quiet" size={size} onClick={event => chooseBot(event.currentTarget, give)}>
        Give to a Bot
      </Button>
    );
  if (promise.given)
    return (
      <Button look="quiet" size={size} onClick={() => onOpenBot(bot.id)}>
        {`${bot.name} is on it`}
      </Button>
    );
  return <Button size={size} onClick={() => give()}>{`Give to ${bot.name}`}</Button>;
}

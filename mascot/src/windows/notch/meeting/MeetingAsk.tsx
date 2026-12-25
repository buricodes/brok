import { Button, MainButton } from '../parts/Button.tsx';
import { useNotch } from '../state/useNotch.ts';
import { notNow, takeNotes } from './meetingActions.ts';
import { MeetingCard } from './MeetingCard.tsx';

export function MeetingAsk() {
  const call = useNotch().meeting.now;
  if (call?.mode !== 'ask') return null;
  const { app, title } = call;
  return (
    <MeetingCard
      title={title ? `${title} has started` : `You are in a call on ${app}`}
      about="Shall I take notes? Nothing joins the call."
    >
      <MainButton onPress={() => takeNotes(call)}>Take notes</MainButton>
      <Button onPress={() => notNow()}>Not now</Button>
      <span className="flex-1" />
      <Button className="mq" onPress={() => notNow({ never: true })}>
        Never on {app}
      </Button>
    </MeetingCard>
  );
}

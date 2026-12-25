import { Title } from '../parts/Title.tsx';
import { isReady } from '../desk/state.ts';
import { Arrow } from '../parts/Arrow.tsx';
import { Button } from '../parts/Button.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { findBots, toggleTopic } from './actions.ts';
import { Floor } from './Floor.tsx';
import { SayField } from './SayField.tsx';
import { TopicWords } from './TopicWords.tsx';
import { chosenTopics, footOf } from './words.ts';

export const WEEK_PAGE =
  'mx-auto flex min-h-0 w-full max-w-welcome-week flex-col px-32 pb-36 max-roomy:px-20 max-roomy:pb-24';

export function WeekScreen({ desk, state }: ScreenProps) {
  const chosen = chosenTopics(state);
  const isOn = (id: string) => chosen.some(topic => topic.id === id);
  const [note, button] = footOf(state.week, chosen.length, isReady(state, 'brain'));
  return (
    <main className={WEEK_PAGE}>
      <Title
        size="week"
        lines={[
          <>
            What fills <em>your week?</em>
          </>,
        ]}
      />
      <p data-in="fade" className="mt-14 max-w-welcome-lead text-welcome-lead text-pretty text-nav">
        Hello, I am Brok. Tell me the way you would tell a friend, and I will find Bots that can take some of
        it.
      </p>
      <SayField desk={desk} state={state} />
      <TopicWords topics={state.topics} isOn={isOn} onToggle={id => toggleTopic(desk, id)} />
      <Floor topics={state.topics} isOn={isOn} isCrowded={chosen.length > 4} />
      <div className="flex min-h-72 items-center justify-between gap-24 pt-20 max-roomy:flex-col max-roomy:items-stretch">
        <p role="status" className="text-pretty text-nav">
          {note}
        </p>
        <Button look="primary" size="big" onClick={() => void findBots(desk)}>
          {button} <Arrow />
        </Button>
      </div>
    </main>
  );
}

import type { PropsWithChildren } from 'react';
import { useLiveNow } from '../liveKeeper.ts';
import { useTools } from '../tools.ts';
import { useJob } from '../useJob.ts';
import type { MeetingPlace } from '../useMeetingPlace.ts';
import { AskMeetings } from './AskMeetings.tsx';
import { EarlierMeetings } from './EarlierMeetings.tsx';
import { KeepRecordings, ListenSwitches } from './ListenSwitches.tsx';
import { LiveHeading } from './LiveHeading.tsx';
import { NextUp } from './NextUp.tsx';
import { SendBrok } from './SendBrok.tsx';
import { Today } from './Today.tsx';
import { WaitingMeetings } from './WaitingMeetings.tsx';
import { Promised } from './Promised.tsx';

const PLACE = 'mx-auto max-w-800 px-32 pt-44 pb-60';

export function HomeView({ meetings }: { meetings: MeetingPlace }) {
  const { home, loadedAt, show, reloadHome, goLive } = meetings;
  const { live } = useLiveNow(useTools().keeper);
  const { run } = useJob();
  if (!home)
    return (
      <div className={PLACE}>
        <WaitingMeetings onTryAgain={reloadHome} />
      </div>
    );
  const { list, todo, settings } = home;
  return (
    <div className={`${PLACE} animate-show`}>
      {live ? (
        <LiveHeading live={live} onBack={() => goLive()} />
      ) : (
        <NextUp home={home} now={loadedAt} onStarted={() => goLive(true)} />
      )}
      <Today home={home} now={loadedAt} />
      {!live && settings.canHear && <SendBrok home={home} />}
      <ListenSwitches settings={settings} onCalendarRead={() => void reloadHome()} />
      {list.some(({ state }) => state === 'done') && (
        <AskMeetings onOpen={(id, at) => run(() => show(id, at))} />
      )}
      {todo.length > 0 && (
        <Section title="Promised in meetings">
          <Promised promises={todo} onGiven={reloadHome} />
        </Section>
      )}
      {list.length > 0 && (
        <>
          <Section title="Earlier">
            <EarlierMeetings meetings={list} onOpen={id => run(() => show(id))} />
          </Section>
          <KeepRecordings settings={settings} />
        </>
      )}
    </div>
  );
}

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <div className="mt-34">
      <h3 className="m-0 text-control font-semibold tracking-section">{title}</h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}

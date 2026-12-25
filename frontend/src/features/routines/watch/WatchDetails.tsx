import type { Watch } from '@shared/watches.ts';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { Actions, type Action } from '../Actions.tsx';
import { desk } from '../Desk.ts';
import { dayInWords } from '@/lib/times.ts';
import { usePageTools } from '../tools.ts';
import { openOutside } from '@/lib/openOutside.ts';
import type { WatchActions } from './useWatchActions.ts';
import { WatchChoices } from '@/components/watch/WatchChoices.tsx';
import { conditionsOf, pacesOf } from './watchWords.ts';

interface WatchDetailsProps {
  watch: Watch;
  actions: WatchActions;
  onFold: () => Promise<unknown>;
}

export function WatchDetails({ watch, actions, onFold }: WatchDetailsProps) {
  const { attempt } = usePageTools();
  const { changing, stopping } = useStore(desk);
  const isChanging = changing === watch.id;
  return (
    <div className="grid gap-x-24 gap-y-14 pt-2 pb-20 ample:grid-cols-[minmax(0,1fr)_minmax(0,250px)] ample:gap-y-0 ample:ps-52">
      <Facts watch={watch} />
      <Changes watch={watch} />
      {isChanging && (
        <div className="col-span-full mt-16 border-t border-rule">
          <WatchChoices
            choices={{ ...watch, conds: conditionsOf(watch), often: pacesOf(watch) }}
            onChange={change => attempt(() => actions.change(watch.id, change))}
          />
        </div>
      )}
      <div className="col-span-full">
        {stopping === watch.id ? (
          <Actions key="sure" isStill actions={surely(watch, actions, onFold)}>
            <p className="m-0 me-4">Stop watching this for good?</p>
          </Actions>
        ) : (
          <WatchButtons key="usual" watch={watch} actions={actions} isChanging={isChanging} />
        )}
      </div>
    </div>
  );
}

const surely = (watch: Watch, actions: WatchActions, onFold: () => Promise<unknown>): Action[] => [
  { label: 'Stop watching', look: 'main', onPress: () => actions.stop(watch, onFold) },
  { label: 'Keep it', isFocused: true, onPress: () => desk.change({ stopping: '' }) },
];

function WatchButtons({
  watch,
  actions,
  isChanging,
}: Omit<WatchDetailsProps, 'onFold'> & { isChanging: boolean }) {
  const { botOf } = usePageTools();
  const isSignedOut = watch.fault?.kind === 'signin';
  const signIn: Action = {
    label: watch.kind === 'app' ? 'Sign in again' : `Sign in for ${botOf(watch.agentId).name}`,
    look: 'main',
    onPress: () => actions.signIn(watch),
  };
  return (
    <Actions
      isStill
      actions={[
        ...(isSignedOut ? [signIn] : []),
        {
          label: 'Look now',
          look: isSignedOut ? 'plain' : 'main',
          isOff: watch.busy,
          onPress: () => actions.lookNow(watch),
        },
        {
          label: isChanging ? 'Done' : 'Change it',
          onPress: () => desk.change({ changing: isChanging ? '' : watch.id }),
        },
        { label: watch.on ? 'Pause' : 'Start again', onPress: () => actions.pause(watch) },
        ...(watch.url ? [{ label: 'Open the page', onPress: () => openOutside(watch.url) }] : []),
        { label: 'Stop watching', look: 'link', onPress: () => desk.change({ stopping: watch.id }) },
      ]}
    />
  );
}

function Facts({ watch }: { watch: Watch }) {
  const { botOf } = usePageTools();
  const facts = [
    [
      watch.fault ? 'What is wrong' : 'What it sees',
      watch.fault ? watch.fault.text : watch.sees || 'Nothing new',
    ],
    ['Tells you when', watch.cond.say],
    ['If it changes', watch.then || 'Only tells you'],
    ['Who', botOf(watch.agentId).name],
  ];
  return (
    <dl className="m-0 grid grid-cols-[104px_minmax(0,1fr)] content-start gap-x-12 gap-y-6">
      {facts.map(([title, fact]) => (
        <div key={title} className="contents">
          <dt className="text-note leading-20 text-dim">{title}</dt>
          <dd className="m-0 wrap-anywhere">{fact}</dd>
        </div>
      ))}
    </dl>
  );
}

function Changes({ watch }: { watch: Watch }) {
  if (!watch.events.length)
    return (
      <div>
        <p className="m-0 text-note leading-20 text-dim">{`No changes since ${dayInWords(watch.createdAt)}.`}</p>
      </div>
    );
  return (
    <div>
      {watch.events.map((event, place) => (
        <div key={place} className="flex gap-12 py-3 text-note">
          <time className="w-64 flex-none text-dim">{dayInWords(event.at)}</time>
          <span className={cn('min-w-0 wrap-anywhere', !event.told && 'text-dim')}>{event.line}</span>
        </div>
      ))}
    </div>
  );
}

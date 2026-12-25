import { useEffect, useRef } from 'react';
import type { SetupItem } from '@shared/welcome.ts';
import { cn } from '@/lib/cn.ts';
import { Button } from '../parts/Button.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { answerJob, checkByHand, copyCommand, notNow, run, saveByHand, stopJob } from './actions.ts';
import { fieldOf, mainPressOf, warningOf, type MainPress } from './choices.ts';
import { DoneStep, Steps } from './Steps.tsx';
import { TypeBox } from './TypeBox.tsx';
import { WhoDoesIt } from './WhoDoesIt.tsx';

const WARNING = 'max-w-welcome-know text-pretty text-welcome-step';
const TYPE_ADDRESS = 'Type your address first.';
const PASTE_FIRST = 'Paste it into the box first.';

interface SetItUpProps extends ScreenProps {
  item: SetupItem;
}

function useTypedValues({ desk, state, item }: SetItUpProps, isAuto: boolean) {
  const secret = useRef<HTMLInputElement>(null);
  const address = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (secret.current) secret.current.value = '';
  }, [state.visits]);

  const field = fieldOf(item, isAuto);
  const refuse = (warning: string) => desk.change({ warning });
  const empty = () => {
    if (secret.current) secret.current.value = '';
  };
  async function answer() {
    const typed = secret.current?.value.trim() ?? '';
    if (secret.current && !typed) return refuse(field?.type === 'email' ? TYPE_ADDRESS : PASTE_FIRST);
    if (await answerJob(desk, typed)) empty();
  }
  async function save() {
    const typed = secret.current?.value.trim();
    const typedAddress = address.current?.value.trim();
    if (!typed || typedAddress === '') return refuse(typedAddress === '' ? TYPE_ADDRESS : PASTE_FIRST);
    if (await saveByHand(desk, typed, typedAddress)) empty();
  }
  return { secret, address, field, answer, save };
}

function Command({ desk, state, command }: ScreenProps & { command: string }) {
  return (
    <div className="mt-10 flex items-center gap-10 rounded-row bg-command py-5 ps-14 pe-5 font-mono text-welcome-code text-command-words">
      <code className="flex-1 font-mono text-welcome-code wrap-anywhere">{command}</code>
      <span className="flex font-sans">
        <Button size="command" onClick={() => copyCommand(desk)}>
          {state.isCopied ? 'Copied' : 'Copy'}
        </Button>
      </span>
    </div>
  );
}

type WarningProps = Omit<SetItUpProps, 'desk'> & { isAuto: boolean };

function Warning({ state, item, isAuto }: WarningProps) {
  const words = warningOf(state, item, isAuto);
  if (!words) return null;
  const isBad = item.job?.state === 'error';
  return (
    <p role="status" className={cn(WARNING, 'mt-10', isBad ? 'text-refused' : 'text-your-turn')}>
      {words}
    </p>
  );
}

function AllSet({ item }: { item: SetupItem }) {
  return (
    <div className="mt-16 min-h-150">
      <DoneStep>{item.how || 'All set.'}</DoneStep>
      {item.after && <p className={cn(WARNING, 'mt-10 text-your-turn')}>{item.after}</p>}
    </div>
  );
}

function CannotHere({ state, item, isAuto }: WarningProps) {
  return (
    <div className="mt-16 min-h-150">
      {item.none && <p className={cn(WARNING, 'mb-8 text-your-turn')}>{item.none}</p>}
      <Warning state={state} item={item} isAuto={isAuto} />
    </div>
  );
}

function Help({ lines }: { lines: string[] }) {
  return (
    <ol className="ms-34 mt-10 grid max-w-welcome-know gap-4 text-welcome-step text-nav">
      {lines.map((line, place) => (
        <li key={place} className="grid grid-cols-[22px_minmax(0,1fr)] gap-12 py-5">
          {line}
        </li>
      ))}
    </ol>
  );
}

interface PressesProps extends SetItUpProps {
  words: string | undefined;
  onPress: () => void;
}

function Presses({ desk, state, item, words, onPress }: PressesProps) {
  const { job } = item;
  return (
    <div className="mt-14 flex flex-wrap items-center gap-8">
      {words && (
        <Button disabled={state.isBusy} onClick={onPress}>
          {words}
        </Button>
      )}
      {job && job.state !== 'error' ? (
        <Button look="words" onClick={() => void stopJob(desk)}>
          Stop
        </Button>
      ) : (
        state.item !== 'brain' && (
          <Button look="words" onClick={() => notNow(desk)}>
            Not now
          </Button>
        )
      )}
      {item.note && <span className="text-welcome-note text-dim">{item.note}</span>}
    </div>
  );
}

export function SetItUp(props: SetItUpProps) {
  const { desk, state, item } = props;
  const { job } = item;
  const isAuto = state.isAuto && !item.none;
  const { secret, address, field, answer, save } = useTypedValues(props, isAuto);
  if (item.ready && !job) return <AllSet item={item} />;
  if (item.cannot) return <CannotHere state={state} item={item} isAuto={isAuto} />;

  const presses: Record<MainPress, () => unknown> = {
    run: () => run(desk),
    check: () => checkByHand(desk),
    answer,
    save,
  };
  const main = mainPressOf(item, isAuto);
  const pressMain = () => {
    if (main && !state.isBusy) void presses[main.press]();
  };
  const help = isAuto ? job?.extra?.help : null;
  const hasAddress = !isAuto && item.address;
  return (
    <>
      <WhoDoesIt desk={desk} isAuto={isAuto} />
      <div className="mt-16 min-h-150">
        {item.none && state.isAuto && <p className={cn(WARNING, 'mb-8 text-your-turn')}>{item.none}</p>}
        <Steps item={item} isAuto={isAuto} />
        {!isAuto && item.cmd && <Command desk={desk} state={state} command={item.cmd} />}
        {help && <Help lines={help} />}
        {(field || hasAddress) && (
          <div className="mt-12 flex flex-wrap gap-8">
            {hasAddress && <TypeBox ref={address} type="email" label="Email address" onEnter={pressMain} />}
            <TypeBox
              key={`${state.item}${job?.at ?? ''}`}
              ref={secret}
              type={field?.type ?? 'text'}
              label={field?.label ?? ''}
              onEnter={pressMain}
            />
          </div>
        )}
        <Warning state={state} item={item} isAuto={isAuto} />
        <Presses {...props} words={main?.words} onPress={pressMain} />
      </div>
    </>
  );
}

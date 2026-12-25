import { useState, type MouseEvent } from 'react';
import { usePageTools } from '../tools.ts';
import { quoted } from '../words.ts';
import { choicesFor, type SlotChoice, type SlotName } from './choices.ts';
import { SlotMenu } from './SlotMenu.tsx';
import { fileInWords, senderInWords, subjectInWords } from './startWords.ts';
import type { Start } from './useStart.ts';

export const SENTENCE =
  'm-0 mt-26 max-w-sentence text-sentence-small font-medium tracking-folder text-pretty wrap-anywhere roomy:text-sentence';

export function CallSentence({ start, name }: { start: Start; name: string }) {
  const about = start.when?.about;
  const which = about ? ` and mentions ${quoted(about)}` : ', whatever it says';
  const bot = usePageTools().botOf(start.agentId).name;
  return <p className={SENTENCE}>{`When the web link is called${which}, ${bot} runs “${name}”.`}</p>;
}

interface OpenSlot {
  name: SlotName;
  button: HTMLElement;
  isByKeyboard: boolean;
}

export function EmailSentence({ start, name }: { start: Start; name: string | null }) {
  const tools = usePageTools();
  const { attempt, bots, botOf } = tools;
  const { emails, when, account, does } = start;
  const [slot, setSlot] = useState<OpenSlot | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const bot = botOf(start.agentId).name;

  function open(slotName: SlotName, { currentTarget: button }: MouseEvent<HTMLElement>) {
    setSlot({ name: slotName, button, isByKeyboard: button.matches(':focus-visible') });
    setIsOpen(true);
  }
  async function pick({ onPick }: SlotChoice) {
    setIsOpen(false);
    await onPick();
    slot?.button.focus({ focusVisible: false, preventScroll: true } as FocusOptions);
  }
  const drawSlot = (slotName: SlotName, words: string, label: string) => (
    <Slot label={label} words={words} onOpen={event => open(slotName, event)} />
  );

  return (
    <>
      <p className={SENTENCE}>
        {'When an email arrives '}
        {emails.accounts.length > 1 && (
          <>{drawSlot('account', account ? `at ${account}` : 'in any inbox', 'Inbox')} </>
        )}
        {drawSlot('who', senderInWords(when), 'Sender')} {drawSlot('file', fileInWords(when), 'File')}
        {', '}
        {drawSlot('about', subjectInWords(when), 'Subject')}
        {', '}
        {name === null ? (
          <>
            {bots.length > 1 ? drawSlot('bot', bot, 'Bot') : bot} {drawSlot('does', does, 'What it does')}.
          </>
        ) : (
          <>
            <b className="font-semibold">{bot}</b>
            {` runs “${name}”.`}
          </>
        )}
      </p>
      <SlotMenu
        slot={slot?.button ?? null}
        isOpen={isOpen}
        isByKeyboard={!!slot?.isByKeyboard}
        choices={slot ? choicesFor(slot.name, start, tools) : []}
        onPick={choice => void attempt(() => pick(choice))}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}

interface SlotProps {
  label: string;
  words: string;
  onOpen: (event: MouseEvent<HTMLElement>) => void;
}

function Slot({ label, words, onOpen }: SlotProps) {
  return (
    <button
      type="button"
      aria-haspopup="menu"
      aria-label={`${label}: ${words}. Click to change`}
      onClick={onOpen}
      className="inline rounded-small p-2 tracking-[inherit] text-pink-soft transition-colors duration-120 ease-[ease] hover:bg-slot-hover hover:text-link-hover"
    >
      <span
        key={words}
        className="animate-reword underline decoration-pink decoration-[1.5px] underline-offset-6"
      >
        {words}
      </span>
    </button>
  );
}

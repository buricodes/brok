import type { ReactNode, Ref } from 'react';
import { AppMark } from '@/components/AppMark.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { AskButtons, AskCard, OPEN_TITLE } from '../AskCard.tsx';
import type { AppReply } from './AppCard.tsx';
import type { AppChoices } from './useAppChoice.ts';

const STAGGER_MS = 40;
const LAST_STAGGERED = 12;
const MARK = 'aspect-square w-34 self-center';

interface AppChoiceProps {
  ref: Ref<HTMLDivElement>;
  question: string;
  choices: AppChoices;
  onReply: (reply: AppReply) => void;
}

export function AppChoice({ ref, question, choices, onReply }: AppChoiceProps) {
  const { apps, showsAll, showAll } = choices;
  return (
    <AskCard ref={ref} label="Choose an app" className="max-w-560">
      <h4 className={OPEN_TITLE}>{question}</h4>
      <div key={showsAll ? 'all' : 'some'} className="mt-8">
        {apps.map((app, place) => (
          <Option key={app.id} place={place} onClick={() => onReply({ act: 'pick', app: app.id })}>
            <AppMark kind={app.id} name={app.name} size={24} className={MARK} />
            <OptionName>{app.name}</OptionName>
            {app.has && <small className="text-tail-left text-dim">Connected</small>}
          </Option>
        ))}
        {!showsAll && (
          <Option place={apps.length} onClick={showAll}>
            <span className={`relative grid flex-none place-items-center ${MARK}`}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M8 3v10M3 8h10" />
              </svg>
            </span>
            <OptionName>Another app</OptionName>
          </Option>
        )}
      </div>
      <AskButtons>
        <SoftButton onClick={() => onReply({ act: 'no', app: '' })}>Do it without an app</SoftButton>
      </AskButtons>
    </AskCard>
  );
}

interface OptionProps {
  place: number;
  onClick: () => void;
  children: ReactNode;
}

const Option = ({ place, onClick, children }: OptionProps) => (
  <button
    type="button"
    onClick={onClick}
    style={{ animationDelay: `${Math.min(place, LAST_STAGGERED) * STAGGER_MS}ms` }}
    className="group/option flex min-h-52 w-full animate-row-in items-center gap-14 border-0 border-b border-solid border-hairline text-start"
  >
    {children}
  </button>
);

const OptionName = ({ children }: { children: string }) => (
  <span className="min-w-0 flex-1">
    <b className="block text-control font-strong wrap-anywhere transition-[color,translate] duration-200 ease-out group-hover/option:translate-x-3 group-hover/option:text-pink-soft">
      {children}
    </b>
  </span>
);

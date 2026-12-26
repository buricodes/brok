import { useState, type ComponentProps } from 'react';
import { pageExportSchema, type Page, type PageExport } from '@shared/pages.ts';
import { Icon } from '@/components/Icon.tsx';
import { RoundButton } from '@/components/RoundButton.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

export type ChooseFormat = (button: HTMLElement, onChosen: (format: string) => void) => void;

interface DeckHeaderProps {
  page: Page;
  botName: string;
  onBack: () => void;
  onAsk: () => void;
  onPresent: () => void;
  onChooseFormat: ChooseFormat;
  onProblem: (problem: string) => void;
}

export function DeckHeader({ page, botName, onBack, onAsk, onPresent, ...rest }: DeckHeaderProps) {
  const { onChooseFormat, onProblem } = rest;
  const { saved, isSaving, save, showSaved } = useSavedDeck(page.id, onProblem);
  return (
    <div className="relative z-3 flex min-h-44 flex-wrap items-center gap-8 broad:flex-nowrap">
      <RoundButton label="Back to Pages" isRaised onClick={onBack}>
        <Icon name="back" className="size-18" />
      </RoundButton>
      <h1 title={page.title} className="m-0 min-w-60 flex-1 truncate text-body font-semibold">
        {page.title}
      </h1>
      <span role="status" className="min-w-0 text-action leading-20 text-dim">
        {isSaving && 'Saving…'}
        {saved && (
          <>
            {`${saved.said} `}
            <WordButton onClick={showSaved} className="text-pink-soft">
              Show
            </WordButton>
          </>
        )}
      </span>
      <WordButton onClick={onAsk} className="order-5 ms-auto text-muted broad:order-none broad:ms-0">
        {`Ask ${botName} to change it`}
      </WordButton>
      <SoftButton onClick={onPresent}>Present</SoftButton>
      <SoftButton
        look="primary"
        aria-haspopup="menu"
        disabled={isSaving}
        onClick={event => onChooseFormat(event.currentTarget, format => void save(format))}
      >
        <Icon name="save" className="size-15" />
        Save
      </SoftButton>
    </div>
  );
}

function useSavedDeck(id: string, onProblem: (problem: string) => void) {
  const [saved, setSaved] = useState<PageExport | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function save(format: string) {
    if (isSaving) return;
    setIsSaving(true);
    setSaved(null);
    try {
      setSaved(await callBrok('page-export', { id, as: format }, pageExportSchema));
    } catch (problem) {
      onProblem(wordsOf(problem));
    }
    setIsSaving(false);
  }

  const showSaved = () =>
    void callBrok('reveal', { path: saved?.path }, doneSchema).catch(problem => onProblem(wordsOf(problem)));

  return { saved, isSaving, save, showSaved };
}

const WordButton = ({ className, ...rest }: ComponentProps<'button'>) => (
  <button
    type="button"
    className={cn(
      'min-h-32 flex-none rounded-button px-8 font-medium whitespace-nowrap hover:text-brightest',
      className,
    )}
    {...rest}
  />
);

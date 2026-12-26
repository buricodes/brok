import type { ReactNode } from 'react';
import type { Page, PageData } from '@shared/pages.ts';
import type { BotLook } from '@shared/usage.ts';
import { Face } from '@/components/Face.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RoundButton } from '@/components/RoundButton.tsx';
import { SoftButton, type SoftButtonProps } from '@/components/SoftButton.tsx';
import { cn } from '@/lib/cn.ts';
import { statusOf } from '../pageWords.ts';

interface ViewerHeaderProps {
  page: Page;
  data: PageData;
  bot: BotLook;
  mainBot: string;
  isBusy: boolean;
  isFull: boolean;
  isCommenting: boolean;
  isSaving: boolean;
  name: ReactNode;
  onBack: () => void;
  onClose: () => void;
  onComment: () => void;
  onLight: () => void;
  onSave: () => void;
  onMore: (button: HTMLElement) => void;
}

export function ViewerHeader({ page, data, bot, mainBot, isBusy, isFull, ...rest }: ViewerHeaderProps) {
  const { isCommenting, isSaving, name, onBack, onClose, onComment, onLight, onSave, onMore } = rest;
  const status = statusOf(page, data, isBusy ? bot.name : '');
  return (
    <header className="flex min-h-60 flex-none items-center gap-10 border-b border-rule py-10 ps-18 pe-14">
      {isFull && (
        <RoundButton label="Back to Pages" onClick={onBack}>
          <Icon name="back" className="size-18" />
        </RoundButton>
      )}
      <Face bot={bot} mainBot={mainBot} size={28} className={cn(isBusy && 'motion-safe:animate-nod')} />
      <div className="min-w-0 flex-1">
        {name}
        <small
          title={status.detail || undefined}
          className={cn('block truncate text-label tabular-nums', status.isBad ? 'text-amber' : 'text-dim')}
        >
          {status.text}
        </small>
      </div>
      <WordyButton
        look={isCommenting ? 'chosen' : 'soft'}
        aria-pressed={isCommenting}
        onClick={onComment}
        icon="comment"
        words={isCommenting ? 'Done' : 'Comment'}
      />
      <WordyButton
        title={page.isLight ? 'Show it dark' : 'Show it light'}
        onClick={onLight}
        icon={page.isLight ? 'moon' : 'sun'}
        words={page.isLight ? 'Dark' : 'Light'}
      />
      {isFull && (
        <WordyButton
          title="Save as a PDF"
          disabled={isSaving}
          onClick={onSave}
          icon="save"
          words={isSaving ? 'Saving' : 'Save'}
        />
      )}
      <RoundButton label="More" onClick={event => onMore(event.currentTarget)}>
        <Icon name="dots" className="size-18" />
      </RoundButton>
      {!isFull && (
        <RoundButton label="Close the page" title="Close" onClick={onClose}>
          <Icon name="cross" weight={1.8} className="size-18" />
        </RoundButton>
      )}
    </header>
  );
}

interface WordyButtonProps extends SoftButtonProps {
  icon: 'comment' | 'save' | 'sun' | 'moon';
  words: string;
}

const WordyButton = ({ icon, words, ...rest }: WordyButtonProps) => (
  <SoftButton className="wordy-motion active:scale-96" {...rest}>
    <Icon name={icon} className="size-16" />
    <span className="max-beside:hidden">{words}</span>
  </SoftButton>
);

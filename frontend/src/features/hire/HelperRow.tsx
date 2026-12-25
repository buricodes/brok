import type { ReactNode } from 'react';
import type { Helper } from '@shared/helpers.ts';
import { Face } from '@/components/Face.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { cn } from '@/lib/cn.ts';

export interface RowActs {
  nameOf: (botId: string) => string | undefined;
  added: Record<string, string>;
  adding: string;
  onAdd: (id: string) => void;
  onUndo: (id: string) => void;
  onOpenChat: (botId: string) => void;
  onSayHello: (botId: string) => void;
}

interface LineProps {
  bot: Pick<Helper, 'id' | 'name' | 'shape' | 'color'>;
  title: string;
  isNews?: boolean;
  text: string;
  faceClassName?: string;
  children?: ReactNode;
}

export function Line({ bot, title, isNews, text, faceClassName, children }: LineProps) {
  return (
    <div className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-18 border-b border-rule py-20 wrap-anywhere motion-safe:animate-helper-in broad:grid-cols-[64px_minmax(0,1fr)_auto]">
      <div className="size-48 broad:size-64">
        <Face bot={bot} mainBot="" place="wk-" className={cn('origin-bottom', faceClassName)} />
      </div>
      <div>
        <h3 role={isNews ? 'status' : undefined} className="m-0 text-helper font-semibold tracking-helper">
          {title}
        </h3>
        <p className="m-0 max-w-[54ch] text-pretty text-helper-note">{text}</p>
      </div>
      {children && (
        <div className="col-start-2 -ms-2 flex items-center gap-4 broad:col-start-auto broad:ms-0">
          {children}
        </div>
      )}
    </div>
  );
}

interface HelperRowProps {
  bot: Helper;
  title: string;
  text: string;
  acts: RowActs;
  onRefuse?: (row: Element | null) => void;
}

export function HelperRow({ bot, title, text, acts, onRefuse }: HelperRowProps) {
  const teamId = acts.added[bot.id];
  if (teamId)
    return (
      <Line
        bot={bot}
        title={`${acts.nameOf(teamId) || bot.name} is on your team`}
        text={`First job: ${bot.first}. It starts when you say yes.`}
        faceClassName="motion-safe:animate-helper-hop"
      >
        <SoftButton className="whitespace-nowrap" onClick={() => acts.onSayHello(teamId)}>
          Say hello
        </SoftButton>
        <WordButton onClick={() => acts.onUndo(bot.id)}>Undo</WordButton>
      </Line>
    );
  return (
    <Line bot={bot} title={title} text={text}>
      <SoftButton
        className="whitespace-nowrap"
        disabled={acts.adding === bot.id}
        onClick={() => acts.onAdd(bot.id)}
      >
        {`Add ${bot.name}`}
      </SoftButton>
      {onRefuse && (
        <WordButton onClick={event => onRefuse(event.currentTarget.parentElement?.parentElement ?? null)}>
          Not for me
        </WordButton>
      )}
    </Line>
  );
}

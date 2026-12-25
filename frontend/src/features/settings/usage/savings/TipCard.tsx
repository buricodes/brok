import { Children, type PropsWithChildren, type ReactNode } from 'react';
import type { BotLook } from '@shared/usage.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';

const BUTTONS_BELOW = 'col-start-2 -col-end-1 mt-10 justify-start';
const BUTTONS_BESIDE =
  'justify-end max-wide:col-start-2 max-wide:-col-end-1 max-wide:mt-8 max-wide:justify-start';

interface TipCardProps extends PropsWithChildren {
  bot: BotLook;
  mainBot: string;
  title: string;
  text?: string;
  isBad?: boolean;
  details?: ReactNode;
}

export function TipCard({ bot, mainBot, title, text, isBad = false, details, children }: TipCardProps) {
  return (
    <section
      className={cn(
        'grid animate-rise items-start gap-x-14 gap-y-6 border-b border-rule py-20 last:border-b-0',
        'grid-cols-[40px_minmax(0,1fr)] wide:grid-cols-[40px_minmax(0,1fr)_auto]',
      )}
    >
      <Face bot={bot} mainBot={mainBot} size={40} />
      <div>
        <h4 className="m-0 text-tip-title font-semibold tracking-tip-title text-pretty wrap-anywhere">
          {title}
        </h4>
        {text && (
          <p
            role="status"
            className={cn(
              'mt-3 max-w-reading text-option text-pretty wrap-anywhere',
              isBad ? 'text-amber' : 'text-dim',
            )}
          >
            {text}
          </p>
        )}
      </div>
      {details && <div className="col-start-2 -col-end-1 min-w-0">{details}</div>}
      {Children.toArray(children).length > 0 && (
        <div className={cn('flex flex-wrap gap-8', details ? BUTTONS_BELOW : BUTTONS_BESIDE)}>{children}</div>
      )}
    </section>
  );
}

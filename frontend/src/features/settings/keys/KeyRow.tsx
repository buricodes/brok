import type { KeyService } from '@shared/keys.ts';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Logo } from '@/components/Logo.tsx';
import { cn } from '@/lib/cn.ts';
import { SERVICES } from '../serviceLogos.ts';
import { ManageKey, type ManageKeyActions } from './ManageKey.tsx';
import { JOBS } from './services.ts';

const MARK = 'inline-grid size-18 place-items-center rounded-half';

export interface KeyRowActions extends ManageKeyActions {
  onOpen: (service: string) => void;
}

interface KeyRowProps extends KeyRowActions {
  service: KeyService;
  isJustAdded: boolean;
  isOpen: boolean;
}

export function KeyRow({ service, isJustAdded, isOpen, onOpen, ...actions }: KeyRowProps) {
  const { id, name, last4 } = service;
  const cell = cn(
    'h-54 border-rule py-9 text-option font-normal',
    !last4 && 'border-b',
    isJustAdded && 'animate-added',
  );
  return (
    <>
      <tr data-key-row={last4 ? id : undefined}>
        <th scope="row" className={cn(cell, 'ps-0 pe-8 text-start')}>
          <div className="flex items-center gap-12">
            <Logo name={SERVICES[id]} />
            <div className="min-w-0">
              <b className="font-strong wrap-anywhere">{name}</b>
              <small className="block text-note wrap-anywhere text-dim">
                {last4 ? `Ends in ${last4}` : 'Not added'}
              </small>
            </div>
          </div>
        </th>
        {JOBS.map(([job]) => (
          <td key={job} className={cn(cell, 'px-0 text-center')}>
            <JobMark isUsed={service.uses.includes(job)} canDo={service.does.includes(job)} />
          </td>
        ))}
        <td className={cn(cell, 'px-0 text-end')}>
          {last4 ? (
            <Button look="quiet" aria-expanded={isOpen} onClick={() => onOpen(isOpen ? '' : id)}>
              {isOpen ? 'Close' : 'Manage'}
            </Button>
          ) : (
            <Button onClick={() => actions.onWant(id)}>Add</Button>
          )}
        </td>
      </tr>
      {last4 && (
        <tr>
          <td colSpan={6} className="h-0 border-b border-rule p-0 text-option font-normal">
            <Fold isOpen={isOpen}>
              <ManageKey service={service} {...actions} onRemoved={() => onOpen('')} />
            </Fold>
          </td>
        </tr>
      )}
    </>
  );
}

function JobMark({ isUsed, canDo }: { isUsed: boolean; canDo: boolean }) {
  if (isUsed)
    return (
      <span role="img" aria-label="In use" className={cn(MARK, 'bg-text text-page')}>
        <Icon name="tick" className="size-12" />
      </span>
    );
  return canDo && <span role="img" aria-label="Can do this" className={cn(MARK, 'shadow-can')} />;
}

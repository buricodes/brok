import { Icon } from '@/components/Icon.tsx';
import { counted } from '@/lib/counted.ts';
import type { Saving } from '@/lib/useSaving.ts';
import { QuietButton } from './QuietButton.tsx';

interface SaveLineProps {
  saving: Saving;
  count: number;
  onSaveAll: () => void;
}

export function SaveLine({ saving, count, onSaveAll }: SaveLineProps) {
  const { isSaving, isSaved, missing, showSaved } = saving;
  const hasMany = count > 1;
  return (
    <div className="-ms-2 flex items-center gap-4 text-detail text-muted">
      <div role="status" className="relative">
        {isSaving && (
          <span className="inline-flex h-28 items-center px-10">
            {hasMany ? `Saving ${counted(count, 'file')}` : 'Saving'}
            <i className="absolute inset-x-10 bottom-0 h-2 origin-left rounded-line bg-text motion-safe:animate-saving" />
          </span>
        )}
        {isSaved && !isSaving && (
          <span className="inline-flex h-28 items-center gap-6 px-10 motion-safe:animate-fade-in">
            <Icon name="tick" className="size-14" />
            {missing
              ? `Saved in Downloads, without ${counted(missing, 'missing file')}`
              : 'Saved in Downloads'}
          </span>
        )}
      </div>
      {isSaved && !isSaving && <QuietButton onClick={showSaved}>Show in Finder</QuietButton>}
      {hasMany && !isSaved && !isSaving && (
        <QuietButton onClick={onSaveAll}>
          <Icon name="save" className="size-16" />
          {`Save all ${count}`}
        </QuietButton>
      )}
    </div>
  );
}

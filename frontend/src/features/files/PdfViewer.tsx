import { useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { countInWords, lookAddress, saveFiles } from '@/lib/chatFiles.ts';
import { sizeInWords } from '@/lib/files.ts';
import { useSaving } from '@/lib/useSaving.ts';
import { OpenElsewhere, ViewerFrame, ViewerNote, type ViewerProps } from './ViewerFrame.tsx';

type Look = 'loading' | 'shown' | 'missing';

export function PdfViewer({ place, facts, ...actions }: ViewerProps) {
  const saving = useSaving();
  const [look, setLook] = useState<Look>('loading');
  const { name, path, size, count } = facts;
  return (
    <ViewerFrame
      facts={facts}
      about={[countInWords(facts), sizeInWords(size)].filter(Boolean).join(', ')}
      saving={saving}
      onSave={() => saving.save(() => saveFiles([place]))}
      {...actions}
    >
      {look === 'missing' ? (
        <ViewerNote>
          Brok cannot show this file. <OpenElsewhere path={path}>Open it</OpenElsewhere>
        </ViewerNote>
      ) : (
        <img
          src={lookAddress(place, true)}
          alt={`The first page of ${name}`}
          onLoad={() => setLook('shown')}
          onError={() => setLook('missing')}
          className={cn(
            'block w-full rounded-bar',
            look === 'loading' ? 'aspect-paper bg-fill-faint' : 'motion-safe:animate-fade-in',
          )}
        />
      )}
      {look === 'shown' && count !== null && count > 1 && (
        <ViewerNote>
          This is the first page. <OpenElsewhere path={path}>{`Open all ${count} pages`}</OpenElsewhere>
        </ViewerNote>
      )}
    </ViewerFrame>
  );
}

import { pageAddress, saveFiles } from '@/lib/chatFiles.ts';
import { sizeInWords } from '@/lib/files.ts';
import { useSaving } from '@/lib/useSaving.ts';
import { OpenElsewhere, ViewerFrame, ViewerNote, type ViewerProps } from './ViewerFrame.tsx';

export function PageViewer({ place, facts, ...actions }: ViewerProps) {
  const saving = useSaving();
  return (
    <ViewerFrame
      facts={facts}
      about={sizeInWords(facts.size)}
      saving={saving}
      onSave={() => saving.save(() => saveFiles([place]))}
      {...actions}
    >
      <div className="flex h-full min-h-320 flex-col">
        <iframe
          src={pageAddress(place)}
          title={facts.name}
          sandbox="allow-scripts"
          className="w-full flex-1 rounded-bar border-0 bg-paper"
        />
        <ViewerNote>
          Shown without the internet, so some pictures may be missing.{' '}
          <OpenElsewhere path={facts.path}>Open it in your browser</OpenElsewhere>
        </ViewerNote>
      </div>
    </ViewerFrame>
  );
}

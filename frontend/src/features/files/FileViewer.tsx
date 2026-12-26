import type { ComponentType } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FileKind } from '@shared/chatFiles.ts';
import { Icon } from '@/components/Icon.tsx';
import { RoundButton } from '@/components/RoundButton.tsx';
import { factsQuery } from '@/lib/chatFiles.ts';
import { wordsOf } from '@/lib/saving.ts';
import { ArchiveViewer } from './ArchiveViewer.tsx';
import { PageViewer } from './PageViewer.tsx';
import { PdfViewer } from './PdfViewer.tsx';
import { TableViewer } from './TableViewer.tsx';
import { ViewerNote, type ViewerActions, type ViewerProps } from './ViewerFrame.tsx';

const VIEWERS: Record<FileKind, ComponentType<ViewerProps>> = {
  table: TableViewer,
  pdf: PdfViewer,
  page: PageViewer,
  archive: ArchiveViewer,
  other: PdfViewer,
};

export function FileViewer({ place, ...actions }: ViewerActions & { place: string }) {
  const { data: facts, isSuccess, error } = useQuery(factsQuery(place));
  if (facts) {
    const Viewer = VIEWERS[facts.kind];
    return <Viewer place={place} facts={facts} {...actions} />;
  }
  return (
    <div className="flex items-start gap-8 px-12 py-13 ps-18">
      <div className="flex-1">
        {isSuccess && <ViewerNote>That file is not there any more.</ViewerNote>}
        {error && <ViewerNote>{wordsOf(error)}</ViewerNote>}
      </div>
      <RoundButton label="Close" onClick={actions.onClose}>
        <Icon name="close" className="size-15" />
      </RoundButton>
    </div>
  );
}

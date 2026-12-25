import { SmallButton } from '@/components/formattedText/SmallButton.tsx';
import { useStore } from '@/lib/Store.ts';
import { cn } from '@/lib/cn.ts';
import { hiddenPreviews } from './HiddenPreviews.ts';
import { linkedPages } from './LinkedPages.ts';
import { linksIn } from './linksIn.ts';
import { PagePreview } from './PagePreview.tsx';
import { PullRequestCard } from './PullRequestCard.tsx';
import { arePreviewsOn } from './useLinkedPages.ts';
import { useSmoothHeight } from './useSmoothHeight.ts';

interface LinkPreviewsProps {
  rowId: string;
  text: string;
}

export function LinkPreviews({ rowId, text }: LinkPreviewsProps) {
  const seen = useStore(linkedPages);
  useStore(hiddenPreviews);
  const box = useSmoothHeight();
  const found = arePreviewsOn() ? linksIn(text) : [];
  const known = found.flatMap(link => {
    const page = seen.get(link)?.page;
    return page ? [{ link, page }] : [];
  });
  const shown = known.filter(({ link }) => !hiddenPreviews.has(rowId, link));
  const hiddenCount = known.length - shown.length;
  return (
    <div
      ref={box}
      className={cn('flex w-full max-w-600 flex-col items-start pt-10 pb-2', !known.length && 'hidden!')}
    >
      {shown.map(({ link, page }) =>
        page.pr ? (
          <PullRequestCard key={link} link={link} request={page} />
        ) : (
          <PagePreview key={link} link={link} page={page} onHide={() => hiddenPreviews.hide(rowId, link)} />
        ),
      )}
      {hiddenCount > 0 && (
        <SmallButton className="mt-4 -ml-9 self-start" onClick={() => hiddenPreviews.showAll(rowId)}>
          {hiddenCount === 1 ? 'Show the preview again' : 'Show the previews again'}
        </SmallButton>
      )}
    </div>
  );
}

import type { StepDetail } from '@shared/work.ts';
import { cn } from '@/lib/cn.ts';
import { StepIcon } from './StepIcon.tsx';
import { fileNameOf } from './stepText.ts';

const SIDES = {
  old: {
    sign: '−',
    most: 3,
    line: 'bg-work-removed text-text-faint line-through decoration-work-strike',
    mark: 'text-red shadow-work-removed',
  },
  new: { sign: '+', most: 5, line: 'bg-work-added', mark: 'text-green shadow-work-added' },
};

const linesOf = (text = '') =>
  text.split('\n').filter((line, place, all) => line.trim() || place < all.length - 1);

export function EditPreview({ detail }: { detail: StepDetail }) {
  const { file, edit = {} } = detail;
  const more = edit.more ?? 0;
  return (
    <div className="overflow-hidden rounded-row bg-work-paper shadow-work-paper">
      <div className="flex items-center gap-6 border-0 border-b border-solid border-work-paper-edge px-11 py-6 text-label leading-22 text-text">
        <StepIcon name="read" size={11} className="text-text-quiet" />
        {fileNameOf(file)}
        {more > 0 && (
          <span className="text-text-faint">{`and ${more} more change${more > 1 ? 's' : ''}`}</span>
        )}
      </div>
      <pre className="m-0 px-0 py-5 font-code text-work-code text-chip-text">
        <Side side="old" text={edit.old} />
        <Side side="new" text={edit.new} />
      </pre>
    </div>
  );
}

function Side({ side, text }: { side: keyof typeof SIDES; text?: string }) {
  const { sign, most, line: look, mark } = SIDES[side];
  return linesOf(text)
    .slice(0, most)
    .map((line, place) => (
      <div
        key={place}
        style={{ '--place': place }}
        className={cn('animate-work-type overflow-hidden pe-12 text-ellipsis whitespace-pre', look)}
      >
        <i className={cn('inline-block w-26 text-center not-italic', mark)}>{sign}</i>
        {line.slice(0, 110) || ' '}
      </div>
    ));
}

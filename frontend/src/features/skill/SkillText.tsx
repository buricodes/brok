import { cn } from '@/lib/cn.ts';
import { linePieces, type Piece } from './text/linePieces.ts';
import type { SkillLineShape } from './text/shapeLines.ts';
import { readableLines, visibleParts, type VisiblePart } from './text/visibleLines.ts';

const INDENT = 20;
const STAGGER_MS = 60;
const LAST_STAGGER = 12;

interface SkillTextProps {
  lines: SkillLineShape[];
  showsGone: boolean;
  hasFolds: boolean;
  opened: number[];
  onOpen: (place: number) => void;
}

export function SkillText({ lines, showsGone, hasFolds, opened, onOpen }: SkillTextProps) {
  const readable = readableLines(lines, showsGone);
  const parts: VisiblePart[] = hasFolds
    ? visibleParts(readable, opened)
    : readable.map(line => ({ line, order: 0 }));
  const isEmpty = parts.every(part => 'line' in part && part.line.isFence);
  return (
    <div className="mt-10 max-w-hint animate-skill-text text-paste leading-28 select-text">
      {parts.map(part =>
        'line' in part ? (
          <SkillLine key={part.line.place} line={part.line} order={part.order} showsGone={showsGone} />
        ) : (
          <button
            key={`more${part.hiddenFrom}`}
            type="button"
            onClick={() => onOpen(part.hiddenFrom)}
            className="my-6 -ml-8 block min-h-36 rounded-button px-8 text-detail leading-28 text-dim transition-colors duration-120 hover:text-brightest"
          >
            {`Show the ${part.hiddenLines} lines that stayed the same`}
          </button>
        ),
      )}
      {isEmpty && <p className="m-0 py-6 text-skill-same text-pretty">It is empty.</p>}
    </div>
  );
}

function lookOf({ isCode, heading, mark, change }: SkillLineShape) {
  const isQuiet = change === 'same' && !heading;
  return cn(
    'm-0 text-pretty wrap-anywhere',
    isQuiet && 'text-skill-same',
    isCode && 'font-mono text-skill-code whitespace-pre-wrap',
    !!heading && 'pt-18 pb-6 font-semibold text-text',
    (heading === 1 || heading === 2) && 'text-figure leading-28',
    !!mark && 'grid grid-cols-[22px_minmax(0,1fr)] py-3',
    !isCode && !heading && !mark && 'py-6',
  );
}

function SkillLine({ line, order, showsGone }: { line: SkillLineShape; order: number; showsGone: boolean }) {
  if (line.isFence) return null;
  const words = linePieces(line, showsGone).map((piece, place) => (
    <Words key={place} piece={piece} order={order} />
  ));
  return (
    <p className={lookOf(line)} style={line.depth ? { marginInlineStart: line.depth * INDENT } : undefined}>
      {line.mark ? (
        <>
          <i className="whitespace-nowrap text-close not-italic tabular-nums">{line.mark}</i>
          <span>{words}</span>
        </>
      ) : (
        words
      )}
    </p>
  );
}

function Words({ piece: { look, text }, order }: { piece: Piece; order: number }) {
  if (look === 'plain') return text;
  if (look === 'gone')
    return <span className="text-close line-through decoration-close decoration-1">{text}</span>;
  return (
    <span
      style={{ animationDelay: `${Math.min(LAST_STAGGER, order) * STAGGER_MS}ms` }}
      className="new-skill-words rounded-code px-3 py-2 text-brightest only:-ms-3 motion-safe:animate-skill-mark"
    >
      {text}
    </span>
  );
}

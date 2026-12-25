import { memo } from 'react';
import type { CodeLook, CodePart } from '@/lib/code/types.ts';
import { useArrivingLines } from './useArrivingLines.ts';

export type CodeLayout = 'lines' | 'alone' | 'said';

const LINE = {
  lines: 'numbered-line',
  alone: 'block ps-14',
  said: 'block *:whitespace-pre-wrap *:wrap-anywhere',
};
const LOOKS: Record<CodeLook, string> = {
  comment: 'text-code-comment',
  string: 'text-code-string',
  keyword: 'text-code-keyword',
  number: 'text-code-number',
  function: 'text-code-function',
  property: 'text-code-property',
  added: 'text-code-added',
  removed: 'text-code-removed',
};

interface CodeLinesProps {
  lines: CodePart[][];
  hiddenLines: number;
  layout: CodeLayout;
}

export const CodeLines = memo(function CodeLines({ lines, hiddenLines, layout }: CodeLinesProps) {
  const place = useArrivingLines(lines.length + (hiddenLines ? 1 : 0));
  return (
    <code ref={place}>
      {lines.map((parts, number) => (
        <span key={number} className={LINE[layout]}>
          <span>{parts.some(([, text]) => text) ? parts.map(drawPart) : ' '}</span>
        </span>
      ))}
      {hiddenLines > 0 && (
        <span className={LINE[layout]}>
          <span className={LOOKS.comment}>
            {`${hiddenLines.toLocaleString('en-GB')} more lines. Copy takes all of them.`}
          </span>
        </span>
      )}
    </code>
  );
});

const drawPart = ([look, text]: CodePart, place: number) =>
  look ? (
    <span key={place} className={LOOKS[look]}>
      {text}
    </span>
  ) : (
    text
  );

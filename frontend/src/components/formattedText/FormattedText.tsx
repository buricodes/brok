import { Fragment, memo } from 'react';
import { readText } from '@/lib/formattedText/readText.ts';
import type { Block } from '@/lib/formattedText/types.ts';
import { CodeBox } from './CodeBox.tsx';
import { DataTable } from './DataTable.tsx';
import { Drawing } from './drawing/Drawing.tsx';
import { InlineText } from './InlineText.tsx';

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4';
const HEADINGS: HeadingTag[] = ['h1', 'h2', 'h3', 'h4'];

export const FormattedText = memo(function FormattedText({ text }: { text: string }) {
  return readText(text).map((block, place) => <OneBlock key={place} block={block} />);
});

export function OneBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'heading': {
      const Heading = HEADINGS[block.level - 1] ?? 'h4';
      return (
        <Heading>
          <InlineText content={block.content} />
        </Heading>
      );
    }
    case 'rule':
      return <hr />;
    case 'quote':
      return (
        <blockquote>
          <InlineText content={block.content} />
        </blockquote>
      );
    case 'list': {
      const List = block.isOrdered ? 'ol' : 'ul';
      return (
        <List>
          {block.items.map((item, place) => (
            <li key={place}>
              <InlineText content={item} />
            </li>
          ))}
        </List>
      );
    }
    case 'paragraph':
      return (
        <p>
          {block.lines.map((line, place) => (
            <Fragment key={place}>
              {place > 0 && <br />}
              <InlineText content={line} />
            </Fragment>
          ))}
        </p>
      );
    case 'table':
      return <DataTable {...block} />;
    case 'code':
      return <CodeBox info={block.info} source={block.source} place={block.place} />;
    case 'drawing':
      return <Drawing key={block.source} source={block.source} isWhole={block.isWhole} />;
  }
}

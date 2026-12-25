import { Fragment, type ReactNode } from 'react';
import type { Inline } from '@/lib/formattedText/types.ts';
import { FilePath } from './FilePath.tsx';
import { ChatPicture } from './ChatPicture.tsx';
import { OneBlock } from './FormattedText.tsx';

const LINK = /^(https?|mailto):/i;

export function InlineText({ content }: { content: Inline[] }): ReactNode {
  return content.map((part, place) => <Fragment key={place}>{drawPart(part)}</Fragment>);
}

function drawPart(part: Inline) {
  if (typeof part === 'string') return part;
  switch (part.kind) {
    case 'bold':
      return (
        <b>
          <InlineText content={part.content} />
        </b>
      );
    case 'italic':
      return (
        <i>
          <InlineText content={part.content} />
        </i>
      );
    case 'struck':
      return (
        <s>
          <InlineText content={part.content} />
        </s>
      );
    case 'link':
      return (
        <a href={LINK.test(part.address) ? part.address : undefined} target="_blank" rel="noreferrer">
          <InlineText content={part.content} />
        </a>
      );
    case 'picture':
      return <ChatPicture address={part.address} name={part.name} />;
    case 'code':
      return part.isPath ? <FilePath path={part.text} /> : <code>{part.text}</code>;
    case 'box':
      return <OneBlock block={part.block} />;
  }
}

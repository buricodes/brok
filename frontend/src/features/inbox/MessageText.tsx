import { Fragment, type ReactNode } from 'react';
import { safeAddress } from '@/lib/safeAddress.ts';

const PIECES =
  /\[([^\]]+)\]\((https?:[^)\s]+)\)|(?<![^\s(*])(https?:\/\/[^\s)]+?)(?=\*\*|[\s)]|$)|\*\*([^*]+)\*\*|`([^`]+)`/;
const BULLET = /^\s*[-*•]\s+(.*)/;

function Link({ address, children }: { address: string; children: ReactNode }) {
  const safe = safeAddress(address);
  if (!safe) return children;
  return (
    <a
      href={safe}
      target="_blank"
      rel="noreferrer"
      className="text-link-blue no-underline decoration-current underline-offset-auto hover:underline"
    >
      {children}
    </a>
  );
}

function pieceOf(found: RegExpExecArray): ReactNode {
  const [, label = '', address = '', bare, bold, code] = found;
  if (bare) return <Link address={bare}>{bare}</Link>;
  if (bold) return <b>{inline(bold)}</b>;
  if (code)
    return (
      <code className="rounded-code bg-fill px-5 py-1 font-inline-code text-inline-code">{inline(code)}</code>
    );
  return <Link address={address}>{label}</Link>;
}

function inline(text: string): ReactNode[] {
  const drawn: ReactNode[] = [];
  let left = text;
  for (let found = PIECES.exec(left); found; found = PIECES.exec(left)) {
    drawn.push(left.slice(0, found.index), <Fragment key={drawn.length}>{pieceOf(found)}</Fragment>);
    left = left.slice(found.index + found[0].length);
  }
  return [...drawn, left];
}

type Block = { words: string } | { bullets: string[] };

function blocksOf(text: string) {
  const blocks: Block[] = [];
  for (const line of text.split('\n')) {
    const bullet = BULLET.exec(line)?.[1];
    const last = blocks.at(-1);
    if (bullet === undefined) blocks.push({ words: line });
    else if (last && 'bullets' in last) last.bullets.push(bullet);
    else blocks.push({ bullets: [bullet] });
  }
  return blocks.filter(block => 'bullets' in block || block.words.trim());
}

export function MessageText({ children }: { children: string }) {
  return blocksOf(children).map((block, place) =>
    'bullets' in block ? (
      <ul key={place} className="m-0 mb-12 ps-20">
        {block.bullets.map((bullet, index) => (
          <li key={index} className="mx-0 my-2">
            {inline(bullet)}
          </li>
        ))}
      </ul>
    ) : (
      <p key={place} className="m-0 mb-12">
        {inline(block.words)}
      </p>
    ),
  );
}

import type { PullFile } from '@shared/pullWatch.ts';
import { counted } from '@/lib/counted.ts';
import { PullCode } from './PullCode.tsx';

export const EveryFile = ({ files }: { files: PullFile[] }) => (
  <ul className="m-0 list-none p-0">
    {files.map(({ path, lines, more }) => (
      <li key={path} className="mt-14">
        <b className="text-detail font-medium wrap-anywhere">{path}</b>
        {lines.length ? (
          <PullCode lines={lines} name={path} />
        ) : (
          <p className="m-0 text-detail text-dim">No lines to show</p>
        )}
        {more > 0 && (
          <p className="m-0 mt-4 text-detail text-dim">
            {counted(more, 'more line', 'more lines')} on GitHub
          </p>
        )}
      </li>
    ))}
  </ul>
);

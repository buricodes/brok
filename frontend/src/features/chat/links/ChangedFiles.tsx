import { Fragment } from 'react';
import type { PullRequest } from '@shared/links.ts';
import { cn } from '@/lib/cn.ts';
import { counted } from './requestState.ts';

interface ChangedFilesProps extends Pick<PullRequest, 'files' | 'count'> {
  isOpen: boolean;
}

export function ChangedFiles({ files, count, isOpen }: ChangedFilesProps) {
  const more = count - files.length;
  return (
    <div className={cn('files-fold grid', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
      <div className={cn('overflow-hidden', isOpen ? 'files-open' : 'files-closed')}>
        <div className="grid max-h-300 grid-cols-[minmax(0,1fr)_auto_44px] items-center gap-x-14 gap-y-7 overflow-y-auto pt-13 text-small tabular-nums wide:grid-cols-[minmax(0,1fr)_auto_72px]">
          {files.map(({ path, add, del }) => (
            <Fragment key={path}>
              <span title={path} className="truncate text-left [direction:rtl]">
                <bdi>{path}</bdi>
              </span>
              <span>
                <i className="text-request-good not-italic">{`+${add}`}</i>{' '}
                <i className="text-request-bad not-italic">{`−${del}`}</i>
              </span>
              <span className="flex h-6 gap-2">
                <i className="min-w-2 rounded-mark bg-level-free" style={{ flex: add }} />
                <i className="min-w-2 rounded-mark bg-level-never" style={{ flex: del }} />
              </span>
            </Fragment>
          ))}
        </div>
        {more > 0 && (
          <p className="mx-0 mt-2 mb-0 text-note text-text-soft">
            {`and ${counted(more, 'more file', 'more files')} on GitHub`}
          </p>
        )}
      </div>
    </div>
  );
}

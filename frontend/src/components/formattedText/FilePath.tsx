import { isPlainPress, useWindowActions } from '@/lib/windowActions.ts';

export function FilePath({ path }: { path: string }) {
  const { revealFile } = useWindowActions();
  return (
    <code data-path={path} onClick={event => revealFile(path, isPlainPress(event))}>
      {path}
    </code>
  );
}

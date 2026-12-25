import { useRef } from 'react';
import { StartEditor } from './starts/StartEditor.tsx';
import { PageToolsProvider, type OutsideActions, type Team } from './tools.ts';
import { RoutineLists } from './RoutineLists.tsx';
import { usePageHandle, type Asked, type PageHandle } from './usePageHandle.ts';
import { useRoutinesPage } from './useRoutinesPage.ts';

export interface RoutinesPageProps extends OutsideActions {
  team: () => Team;
  asked: Asked;
  onPage: (page: PageHandle) => void;
}

export function RoutinesPage(props: RoutinesPageProps) {
  const { asked, onPage } = props;
  const box = useRef<HTMLDivElement>(null);
  const page = useRoutinesPage(props);
  usePageHandle(page, box, asked, onPage);

  return (
    <PageToolsProvider value={page.tools}>
      <div
        ref={box}
        className="mx-auto max-w-routines px-24 pb-40 text-option motion-reduce:**:animate-none! motion-reduce:**:duration-1! [&_button]:text-start [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-pink-soft [&_[data-choice-field]:focus-visible]:outline-2 [&_[data-choice-field]:focus-visible]:outline-pink-soft"
      >
        {page.isShown &&
          (page.editing ? (
            <StartEditor
              key={page.editing.id}
              routine={page.editing.routine}
              agentId={page.agentId}
              onLeave={page.stopEditing}
              onReload={page.reload}
            />
          ) : (
            <RoutineLists page={page} />
          ))}
      </div>
    </PageToolsProvider>
  );
}

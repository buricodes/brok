import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { getFromBrok } from '@/lib/api.ts';
import { useStore } from '@/lib/Store.ts';
import { CloseButton } from '../CloseButton.tsx';
import { MarkUp, type MarkUpNews, type Picture } from './MarkUp.ts';
import { PictureStage } from './PictureStage.tsx';
import { Notes } from './Notes.tsx';
import { NextSteps } from './NextSteps.tsx';
import { keepTabInside } from '../keepTabInside.ts';
import { titleFor } from './titles.ts';

const painterSchema = z.object({ canEdit: z.boolean() });

export interface MarkUpDialogProps {
  agentId: string;
  botName: string;
  picture: Picture;
  isBotWorking: () => boolean;
  listen: (hear: (news: MarkUpNews) => void) => () => void;
  onAddKey: () => void;
  onClose: () => void;
}

export function MarkUpDialog(props: MarkUpDialogProps) {
  const { agentId, botName, picture, isBotWorking, listen, onAddKey, onClose } = props;
  const [work] = useState(() => new MarkUp(agentId, picture, isBotWorking));
  const state = useStore(work);
  const box = useRef<HTMLDivElement>(null);
  const { data: painter } = useQuery({
    queryKey: ['can-edit-pictures'],
    queryFn: () => getFromBrok('/brok/media', painterSchema),
    gcTime: 0,
  });

  useLayoutEffect(() => box.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const stopListening = listen(work.hear);
    return () => {
      stopListening();
      work.leave();
    };
  }, [listen, work]);
  useLayoutEffect(() => {
    if (state.focus) box.current?.querySelector<HTMLElement>(`[data-note="${state.focus.note}"]`)?.focus();
  }, [state.focus]);

  function pressKey(event: KeyboardEvent<HTMLDivElement>) {
    const hasCommand = event.metaKey || event.ctrlKey;
    if (event.key === 'z' && hasCommand && !(event.target instanceof HTMLTextAreaElement)) {
      event.preventDefault();
      work.undo();
    }
    if (event.key === 'Enter' && hasCommand && state.stage === 'mark') void work.give();
    if (event.key === 'Tab') keepTabInside(event);
  }

  const [title, about] = titleFor(state, botName);
  return (
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label="Mark up a picture"
      tabIndex={-1}
      onKeyDown={pressKey}
      className="mark-up relative grid h-screen w-screen grid-rows-[minmax(0,1fr)_minmax(180px,42vh)] bg-night text-text roomy:grid-cols-[minmax(0,1fr)_320px] roomy:grid-rows-none"
    >
      <PictureStage work={work} state={state} />
      <aside
        aria-label="Your notes"
        className="flex min-h-0 flex-col border-0 border-t border-solid border-rule bg-page p-18 roomy:border-x roomy:border-t-0 roomy:border-r-quiet-fill roomy:px-22 roomy:pt-26 roomy:pb-22"
      >
        <h2 className="m-0 pe-40 text-figure font-semibold tracking-ask">{title}</h2>
        <p className="mx-0 mt-4 mb-0 text-detail leading-19 text-dim">{about}</p>
        <Notes work={work} state={state} />
        <NextSteps
          work={work}
          state={state}
          botName={botName}
          needsKey={painter?.canEdit === false}
          onAddKey={onAddKey}
          onClose={onClose}
        />
      </aside>
      <CloseButton
        cross="size-18"
        onClick={onClose}
        className="absolute end-14 top-12 z-3 roomy:end-16 roomy:top-16"
      />
    </div>
  );
}

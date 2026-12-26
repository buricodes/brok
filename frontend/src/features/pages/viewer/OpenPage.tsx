import { useState } from 'react';
import type { Page } from '@shared/pages.ts';
import { botOf } from '../botOf.ts';
import { CommentForm } from './CommentForm.tsx';
import { PageFrames } from './PageFrames.tsx';
import { PageName } from './PageName.tsx';
import type { ViewerProps } from './PageViewer.tsx';
import { useComments } from './useComments.ts';
import { useFrameEvents } from './useFrameEvents.ts';
import { useFrames } from './useFrames.ts';
import { useIsWorking } from './useIsWorking.ts';
import { usePageActions } from './usePageActions.ts';
import { usePageData } from './usePageData.ts';
import { useQuestion } from './useQuestion.ts';
import { ViewerFooter, type Question } from './ViewerFooter.tsx';
import { ViewerHeader } from './ViewerHeader.tsx';

export function OpenPage({ page, isFull, bots, mainBot, onSaid, ...rest }: ViewerProps & { page: Page }) {
  const { onMenu, onVersions, onBack, onClose } = rest;
  const bot = botOf(bots, page.agentId);
  const { question, setQuestion, answer } = useQuestion(onSaid);
  const [isNaming, setIsNaming] = useState(false);
  const held = useFrames(page.v);
  const { post } = held;
  const { data, readAgain } = usePageData(page, {
    onData: fresh => post({ type: 'data', data: fresh }),
    onProblem: onSaid,
  });
  const comments = useComments(page, { botName: bot.name, post, onSaid });
  const isWorking = useIsWorking(page.agentId, rest.workingBots, comments.settle);

  function ask(next: Question) {
    comments.drop();
    setQuestion(next);
  }
  const { hear, top } = useFrameEvents({
    page,
    botName: bot.name,
    comments,
    question,
    ask,
    readAgain,
    onSaid,
  });

  const { isSaving, savePdf, rename, turnLight, goBackTo, askToDelete } = usePageActions(page, {
    ask,
    post,
    onSaid,
  });
  const openMenu = (button: HTMLElement) =>
    onMenu(button, page, {
      fresh: readAgain,
      pdf: () => void savePdf(),
      name: () => setIsNaming(true),
      past: () => onVersions(button, page, version => void goBackTo(version)),
      bin: askToDelete,
    });
  const isBusy = isWorking && comments.isSent;
  return (
    <div className="flex size-full min-h-0 flex-col bg-page text-option [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-pink-soft">
      <ViewerHeader
        page={page}
        data={data}
        bot={bot}
        mainBot={mainBot}
        isBusy={isBusy}
        isFull={isFull}
        isCommenting={comments.isOn}
        isSaving={isSaving}
        name={
          <PageName
            title={page.title}
            isNaming={isNaming}
            onNamed={title => {
              setIsNaming(false);
              void rename(title);
            }}
          />
        }
        onBack={onBack}
        onClose={onClose}
        onComment={() => {
          setQuestion(null);
          comments.turn(!comments.isOn);
        }}
        onLight={() => void turnLight(!page.isLight)}
        onSave={() => void savePdf()}
        onMore={openMenu}
      />
      <div className="relative min-h-0 flex-1 overflow-hidden bg-page">
        {isBusy && <WorkingLine />}
        <PageFrames page={page} isFull={isFull} isCommenting={comments.isOn} {...{ held, hear, top }} />
        {comments.picked && (
          <CommentForm
            key={comments.picked.key}
            box={comments.picked.box}
            onAdd={comments.add}
            onCancel={comments.drop}
          />
        )}
      </div>
      <ViewerFooter
        question={question}
        comments={comments}
        botName={bot.name}
        onAnswer={isYes => void answer(isYes)}
      />
    </div>
  );
}

const WorkingLine = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute start-0 top-0 z-3 h-2 w-[34%] rounded-line bg-linear-to-r from-transparent via-pink to-transparent motion-safe:animate-working-line motion-reduce:w-full"
  />
);

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Task } from '@shared/tasks.ts';
import { Button } from '@/components/Button.tsx';
import { FormattedText } from '@/components/formattedText/FormattedText.tsx';
import { cn } from '@/lib/cn.ts';
import { comeIn, comeInTogether, play, SPRING } from '../motion/play.ts';
import { Answers } from '../rows/Answers.tsx';
import { ROW, ROW_SLIM } from '../rows/TaskRow.tsx';
import { useTasks } from '../TasksContext.ts';
import { TaskTrail } from './TaskTrail.tsx';
import { clockOf } from '@/lib/times.ts';

const MOST_SAID = 8;
const MOST_STEPS = 20;

export function TaskStory({ task, botName }: { task: Task; botName: string }) {
  const story = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (story.current) bringIn(story.current);
  }, []);
  return (
    <div ref={story} className="overflow-auto overscroll-contain px-26 pt-4 pb-28 wrap-anywhere">
      <div>
        <h2 className="m-0 text-title font-semibold tracking-title text-balance">{task.name}</h2>
        {task.brief && (
          <p className="m-0 mt-8 line-clamp-8 text-pretty whitespace-pre-wrap text-dim">{task.brief}</p>
        )}
        {task.from && <p className="m-0 mt-8 text-pretty text-dim">{`${task.from} asked for this.`}</p>}
      </div>
      {task.state === 'need' && <Question task={task} botName={botName} />}
      <TaskTrail task={task} />
      {task.log.length > 0 && <Said task={task} botName={botName} />}
      {isResultShown(task) && (
        <Part title={task.state === 'done' ? 'What came out of it' : 'The last word'}>
          <div className="result-text select-text">
            <FormattedText text={task.result} />
          </div>
        </Part>
      )}
      {task.files.length > 0 && <Files files={task.files} />}
    </div>
  );
}

function bringIn(story: Element) {
  comeInTogether(story.children, 18, 0, 50);
  [...story.querySelectorAll('[data-trail] li')].slice(0, MOST_STEPS).forEach((step, place) => {
    comeIn(step, 'translateY(12px)', { duration: 420, delay: 140 + place * 60 });
    play(step.querySelector('i'), [{ transform: 'scale(0)' }, { transform: 'none' }], {
      duration: 700,
      easing: SPRING,
      delay: 180 + place * 60,
    });
  });
}

function isResultShown({ state, askKind, result, ask }: Task) {
  if (!result) return false;
  if (state === 'done' || state === 'open') return true;
  return state === 'need' && askKind === 'asked' && result.trim() !== ask.trim();
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="m-0 mt-26 mb-10 text-detail font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function Question({ task, botName }: { task: Task; botName: string }) {
  return (
    <div data-asking className="mt-22">
      <span className="font-serif text-verb font-normal text-pink-soft italic">{`${botName} asks`}</span>
      <p className="m-0 mt-4 text-question-asked text-pretty whitespace-pre-wrap">{task.ask}</p>
      {task.opts.length > 0 && (
        <div data-answers className="relative z-1 mt-11 flex flex-wrap gap-8">
          <Answers task={task} />
        </div>
      )}
    </div>
  );
}

function Said({ task, botName }: { task: Task; botName: string }) {
  return (
    <Part title="Along the way">
      <div className="grid gap-10">
        {task.log.slice(-MOST_SAID).map(({ me, at, t }, place) => (
          <p key={`${at}|${place}`} className="m-0 text-pretty text-muted">
            <b className="font-semibold text-text">{me ? 'You' : botName}</b>{' '}
            <span className="text-dim tabular-nums">{clockOf(at)}</span>
            <br />
            {t}
          </p>
        ))}
      </div>
    </Part>
  );
}

function Files({ files }: Pick<Task, 'files'>) {
  const { openFile } = useTasks().actions;
  return (
    <Part title="Made for you">
      {files.map(({ path, name }) => (
        <div key={path} className={cn(ROW, ROW_SLIM)}>
          <span className="min-w-0 flex-1 truncate">{name}</span>
          <span className="relative z-1 flex flex-none">
            <Button onClick={() => openFile(path)}>Open</Button>
          </span>
        </div>
      ))}
    </Part>
  );
}

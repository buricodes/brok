import { useLayoutEffect, useRef } from 'react';
import { Face } from '@/components/Face.tsx';
import { Actions, type Action } from '../Actions.tsx';
import { ListTitle } from '../ListTitle.tsx';
import { PageButton } from '@/components/PageButton.tsx';
import { QuietNote } from '../QuietNote.tsx';
import { SmallTitle } from '../SmallTitle.tsx';
import { usePageTools } from '../tools.ts';
import { OwnWords } from './OwnWords.tsx';
import { CallSentence, EmailSentence } from './StartSentence.tsx';
import { isCallAbout, resultInWords } from './startWords.ts';
import { TriedCalls, TriedEmails } from './TriedList.tsx';
import { useStart, type Start, type StartEditorProps } from './useStart.ts';

export function StartEditor(props: StartEditorProps) {
  const tools = usePageTools();
  const top = useRef<HTMLDivElement>(null);
  const start = useStart(props, tools);
  const { emails, isLink } = start;
  const { onLeave, routine } = props;

  useLayoutEffect(() => {
    const page = top.current?.closest('#page');
    if (page) page.scrollTop = 0;
  }, []);

  return (
    <div ref={top}>
      <PageButton look="link" onClick={onLeave} className="mt-10 -mb-10 -ms-10 inline-block">
        Back to Routines
      </PageButton>
      <div className="mb-4 text-page-title font-semibold">Only when it matters</div>
      <div className="mb-18 text-control text-text-quiet">{hintFor(start)}</div>
      {emails.isLoading && <LookingAtEmails agentId={start.agentId} />}
      {!emails.isLoading && emails.hasNoAccount && <NoAccount />}
      {!emails.isLoading &&
        !emails.hasNoAccount &&
        (isLink && routine ? (
          <LinkStart start={start} {...props} routine={routine} />
        ) : (
          <EmailStart start={start} {...props} />
        ))}
    </div>
  );
}

function hintFor({ emails, isLink }: Start) {
  if (emails.hasNoAccount) return 'Start a Bot when a certain email arrives.';
  return isLink ? 'The Bot starts only when the words fit.' : 'Click the pink words to change them.';
}

function LookingAtEmails({ agentId }: { agentId: string }) {
  const { botOf, mainBot } = usePageTools();
  return (
    <div role="status" className="mt-16 flex items-center gap-14 text-dim">
      <Face bot={botOf(agentId)} mainBot={mainBot} size={34} className="animate-glance" />
      <span>Looking at your last emails</span>
    </div>
  );
}

function NoAccount() {
  const { onSay, mainBot } = usePageTools();
  const connect: Action = {
    label: 'Connect my email',
    look: 'main',
    onPress: () => onSay('Connect my email', mainBot),
  };
  return (
    <>
      <SmallTitle className="mt-28">No email account yet</SmallTitle>
      <QuietNote>Connect one and you can try this against the emails you already have.</QuietNote>
      <Actions actions={[connect]} />
    </>
  );
}

const CHECKING = <span className="text-note leading-20 text-dim">Checking uses no AI</span>;

type StartProps = StartEditorProps & { start: Start };

function LinkStart({
  start,
  routine,
  onLeave,
}: StartProps & { routine: NonNullable<StartProps['routine']> }) {
  const { attempt } = usePageTools();
  const { calls } = routine.look;
  const hits = calls.filter(({ text }) => isCallAbout(start.when, text)).length;
  return (
    <>
      <CallSentence start={start} name={routine.name} />
      <OwnWords start={start} />
      {start.when?.about && (
        <div>
          <PageButton look="link" onClick={() => void attempt(() => start.changeWhen({ about: undefined }))}>
            Start it every time instead
          </PageButton>
        </div>
      )}
      <ListTitle
        title={
          calls.length
            ? resultInWords(hits, `the last ${calls.length} ${calls.length === 1 ? 'call' : 'calls'}`)
            : 'No calls yet to try it on'
        }
      >
        {CHECKING}
      </ListTitle>
      <TriedCalls start={start} calls={calls} />
      <Actions
        actions={[
          { label: 'Keep this', look: 'main', onPress: start.keep },
          { label: 'Cancel', look: 'link', onPress: onLeave },
        ]}
      />
    </>
  );
}

function EmailStart({ start, routine, onLeave }: StartProps) {
  const { list } = start.emails;
  const hits = list.filter(email => email.hit).length;
  return (
    <>
      <EmailSentence start={start} name={routine && routine.name} />
      {start.fault && (
        <p role="alert" className="mx-0 my-[1em]">
          {start.fault}
        </p>
      )}
      {start.isInOwnWords && <OwnWords start={start} />}
      <ListTitle
        isLive
        title={
          list.length
            ? resultInWords(hits, `your last ${list.length} ${list.length === 1 ? 'email' : 'emails'}`)
            : 'No emails in the last two weeks to try it on'
        }
      >
        {CHECKING}
      </ListTitle>
      <TriedEmails emails={list} agentId={start.agentId} />
      <EndOfStart start={start} isNew={!routine} onLeave={onLeave} />
    </>
  );
}

function EndOfStart({ start, isNew, onLeave }: { start: Start; isNew: boolean; onLeave: () => void }) {
  const { botOf } = usePageTools();
  if (start.made)
    return (
      <Actions
        actions={[
          { label: 'Undo', look: 'link', onPress: start.undo },
          { label: 'Back to Routines', onPress: onLeave },
        ]}
      >
        <span role="status" className="me-4">
          {`Started. ${botOf(start.agentId).name} begins with the next email that fits.`}
        </span>
      </Actions>
    );
  const ownWords: Action = {
    label: 'Say it in your own words',
    look: 'link',
    onPress: start.useOwnWords,
  };
  return (
    <Actions
      actions={[
        {
          label: isNew ? 'Start this routine' : 'Keep this',
          look: 'main',
          isOff: start.isSaving,
          onPress: start.keep,
        },
        ...(start.isInOwnWords ? [] : [ownWords]),
      ]}
    />
  );
}

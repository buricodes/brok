import { useRef, type ReactNode } from 'react';
import type { Welcome } from '@shared/welcome.ts';
import { cn } from '@/lib/cn.ts';
import { Button } from '../parts/Button.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { notNow } from './actions.ts';
import { askForInterview, giveFolder, pickFolder, refuseInterview, stopUsingFolder } from './notes.ts';
import { DoneStep } from './Steps.tsx';
import { TypeBox } from './TypeBox.tsx';

const ONLY_READ = 'They only read it. Nothing in it is changed.';
const EMPTY =
  'It is empty for now. Your Bots read the text and Markdown files you put there, as soon as they are there.';

type Kind = 'folder' | 'chat' | 'vaults' | 'nothing';

function kindOf({ folder, vaults, met }: Welcome['about'], wantsInterview: boolean): Kind {
  if (folder && !folder.missing) return 'folder';
  if (met || wantsInterview) return 'chat';
  return vaults.length ? 'vaults' : 'nothing';
}

function Say({ isUnderStep, children }: { isUnderStep?: boolean; children: ReactNode }) {
  return (
    <p
      className={cn('mb-4 max-w-welcome-know text-welcome-know text-pretty text-dim', isUnderStep && 'ms-34')}
    >
      {children}
    </p>
  );
}

function Vaults({ desk, state }: ScreenProps) {
  return (
    <div className="mt-10 grid">
      {state.welcome.about.vaults.map(({ path, name, where }) => (
        <button
          key={path}
          type="button"
          onClick={() => void giveFolder(desk, path)}
          className="flex min-h-44 items-baseline justify-between gap-14 border-t border-track-soft last:border-b"
        >
          <b className="font-semibold">{name}</b>
          <span className="truncate text-welcome-tab text-dim">{where}</span>
        </button>
      ))}
    </div>
  );
}

function WhatItKnows({ kind, desk, state }: ScreenProps & { kind: Kind }) {
  const { about, here } = state.welcome;
  if (kind === 'folder')
    return (
      <>
        <DoneStep>{`Your Bots can read ${about.folder?.name}, in ${about.folder?.where}`}</DoneStep>
        <Say isUnderStep>{about.folder?.count ? ONLY_READ : EMPTY}</Say>
      </>
    );
  if (kind === 'chat')
    return (
      <>
        <DoneStep>
          {state.wantsInterview ? 'Brok asks you at the end, in the chat' : 'Brok asks you in the chat'}
        </DoneStep>
        <Say isUnderStep>Six short questions. You can see and remove what it learns.</Say>
      </>
    );
  if (kind === 'vaults')
    return (
      <>
        <Say>{`Obsidian is on ${here}. Choose a vault and your Bots can read it.`}</Say>
        <Vaults desk={desk} state={state} />
      </>
    );
  return <Say>Six short questions in the chat, about a minute. You can see and remove what it learns.</Say>;
}

interface ChoicesProps extends ScreenProps {
  kind: Kind;
  onFolder: () => void;
}

function Choices({ kind, desk, state, onFolder }: ChoicesProps) {
  const choice = (place: number, words: string, press: () => unknown, look?: 'words') => (
    <Button key={place} look={look} disabled={state.isBusy} onClick={() => void press()}>
      {words}
    </Button>
  );
  if (state.isTyping)
    return [
      choice(0, 'Use this folder', onFolder),
      choice(1, 'Cancel', () => desk.change({ isTyping: false, warning: '' }), 'words'),
    ];
  if (kind === 'folder')
    return [
      choice(0, 'Choose another folder', onFolder, 'words'),
      choice(1, 'Stop using it', () => stopUsingFolder(desk), 'words'),
    ];
  if (kind === 'chat')
    return [
      choice(0, 'I also have a notes folder', onFolder, 'words'),
      state.wantsInterview && choice(1, 'Do not ask me', () => refuseInterview(desk), 'words'),
    ];
  const hasVaults = kind === 'vaults';
  return [
    choice(0, hasVaults ? 'Let Brok ask me instead' : 'Let Brok get to know me', () => askForInterview(desk)),
    choice(1, hasVaults ? 'Another folder' : 'I already have a notes folder', onFolder, 'words'),
    choice(2, 'Not now', () => notNow(desk), 'words'),
  ];
}

export function KnowYou({ desk, state }: ScreenProps) {
  const box = useRef<HTMLInputElement>(null);
  const { folder } = state.welcome.about;
  const kind = kindOf(state.welcome.about, state.wantsInterview);
  const missing = folder?.missing
    ? `The folder ${folder.name} is not there any more. Choose it again, or let Brok ask you.`
    : '';
  const warning = state.warning || missing;
  const chooseFolder = () => void pickFolder(desk, box.current?.value.trim() ?? '');
  return (
    <div className="mt-16">
      <WhatItKnows kind={kind} desk={desk} state={state} />
      {state.isTyping && (
        <div className="mt-12 flex flex-wrap gap-8">
          <TypeBox
            ref={box}
            autoFocus
            type="text"
            label="Folder"
            placeholder="The folder, for example ~/Notes"
            onEnter={() => !state.isBusy && chooseFolder()}
          />
        </div>
      )}
      {warning && (
        <p role="status" className="mt-10 max-w-welcome-know text-welcome-step text-pretty text-your-turn">
          {warning}
        </p>
      )}
      <div className="mt-18 flex flex-wrap items-center gap-8">
        <Choices kind={kind} desk={desk} state={state} onFolder={chooseFolder} />
      </div>
    </div>
  );
}

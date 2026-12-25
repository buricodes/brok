import { useRef } from 'react';
import type { ReadyFilm } from '@shared/film.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { useStore } from '@/lib/Store.ts';
import type { ChatAround } from '../../chat.ts';
import { FilmNotes } from './FilmNotes.tsx';
import { FilmParts } from './FilmParts.tsx';
import { FilmScreen } from './FilmScreen.tsx';
import type { FilmView, FilmViewState } from './FilmView.ts';
import { FilmButtons, FilmHint, LinkButton } from './pieces.tsx';
import { StayAtEnd } from './StayAtEnd.tsx';
import { useFilmActions } from './useFilmActions.ts';
import { useFilmPlayer } from './useFilmPlayer.ts';

interface FinishedFilmProps {
  rowId: string;
  film: ReadyFilm;
  view: FilmView;
  around: ChatAround;
}

export function FinishedFilm({ rowId, film, view, around }: FinishedFilmProps) {
  const { bot, isLive, tools } = around;
  const look = useStore(view);
  const screen = useRef<HTMLVideoElement>(null);
  const player = useFilmPlayer(screen, film, view, tools.showLarge);
  const actions = useFilmActions(rowId, film, view, around);

  function point() {
    player.pause();
    view.change({ mode: 'point', notes: [] });
  }
  function jump(seconds: number) {
    player.pause();
    player.goTo(seconds);
  }

  if (look.isGone) return <DeletedFilm title={film.title} onOpen={actions.open} />;
  return (
    <StayAtEnd changedBy={shapeOf(look)}>
      <FilmScreen screen={screen} film={film} look={look} player={player} botName={bot.name} />
      <FilmParts film={film} seconds={look.seconds} onOpen={player.openPart} />
      {look.mode === 'point' ? (
        <FilmNotes
          view={view}
          notes={look.notes}
          isSending={look.isSending}
          botName={bot.name}
          onJump={jump}
          onSend={actions.send}
        />
      ) : look.mode === 'sent' && isLive ? (
        <OnIt botName={bot.name} />
      ) : (
        <FilmButtons>
          <SoftButton look="primary" onClick={actions.open}>
            Open the page
          </SoftButton>
          <SoftButton onClick={point}>Point at something</SoftButton>
          <LinkButton onClick={actions.save}>Save the film</LinkButton>
        </FilmButtons>
      )}
    </StayAtEnd>
  );
}

const shapeOf = ({ mode, notes, isPlaying, isSending }: FilmViewState) =>
  [mode, notes.length, isPlaying, isSending].join();

const DeletedFilm = ({ title, onOpen }: { title: string; onOpen: () => void }) => (
  <>
    <FilmHint>{`The film “${title}” was deleted from your Library.`}</FilmHint>
    <FilmButtons>
      <SoftButton onClick={onOpen}>Open the page</SoftButton>
    </FilmButtons>
  </>
);

const OnIt = ({ botName }: { botName: string }) => (
  <FilmHint role="status" className="mt-12">
    <b className="block text-body font-semibold text-text">On it</b>
    {`${botName} makes the change and films it again.`}
  </FilmHint>
);

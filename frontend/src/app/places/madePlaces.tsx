import { DeckPage } from '@/features/decks/index.ts';
import { LibraryPage } from '@/features/library/index.ts';
import { PageList, PageViewer } from '@/features/pages/index.ts';
import { useStore } from '@/lib/Store.ts';
import { usePages } from '@/lib/usePages.ts';
import { writeTo } from '../actions/chat.ts';
import { openLibraryItem } from '../actions/library.ts';
import { chooseFormat, pageViewerActions } from '../actions/pageMenus.tsx';
import { openPageLarge, openPlace } from '../actions/places.ts';
import { dialogStore } from '../state/dialog.ts';
import { menuStore } from '../state/menu.ts';
import { attempt, note } from '../state/note.ts';
import type { OpenOptions } from '../state/place.ts';
import { team } from '../state/team.ts';
import type { PlaceProps } from './placeProps.ts';

export function LibraryPlace() {
  const { main, agents } = useStore(team);
  return <LibraryPage bots={agents} mainBot={main} onOpen={openLibraryItem} onProblem={note} />;
}

export function PagesPlace({ options }: PlaceProps) {
  if (options.deck) return <DeckPlace {...options} deck={options.deck} />;
  return options.item ? <OnePage id={options.item} /> : <AllPages />;
}

const ask = (botId: string, words: string) => void attempt(() => writeTo(botId, words));

function AllPages() {
  const { main, agents } = useStore(team);
  return (
    <PageList
      bots={agents}
      mainBot={main}
      onOpen={id => void attempt(() => openPageLarge(id))}
      onAsk={words => ask(main, words)}
    />
  );
}

function OnePage({ id }: { id: string }) {
  const { main, agents, live } = useStore(team);
  return (
    <PageViewer id={id} isFull bots={agents} mainBot={main} workingBots={live} {...pageViewerActions(true)} />
  );
}

const isCovered = () => dialogStore.state.isOpen || menuStore.state.isOpen;

function DeckPlace({ item, deck }: OpenOptions & Required<Pick<OpenOptions, 'deck'>>) {
  const { data } = usePages();
  const page = data?.list.find(({ id }) => id === item);
  if (!page) return null;
  return (
    <DeckPage
      page={page}
      deck={deck}
      botName={team.nameOf(page.agentId) ?? 'Brok'}
      isCovered={isCovered}
      onBack={() => openPlace('pages')}
      onAsk={words => ask(page.agentId, words)}
      onChooseFormat={chooseFormat}
      onProblem={note}
    />
  );
}

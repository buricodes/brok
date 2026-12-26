import { useMemo } from 'react';
import type { MeetingsHome } from '@shared/meetings.ts';
import { HomeView } from './home/HomeView.tsx';
import { LiveView } from './live/LiveView.tsx';
import { NotesPage } from './notes/NotesPage.tsx';
import { ToolsContext, type MeetingTools } from './tools.ts';
import { useLiveNow } from './liveKeeper.ts';
import { useMeetingPlace } from './useMeetingPlace.ts';

interface MeetingsPageProps extends MeetingTools {
  item?: string;
  onHome: (home: MeetingsHome) => void;
}

export function MeetingsPage({ item, onHome, ...given }: MeetingsPageProps) {
  const { bots, mainBot, keeper, chooseBot, onOpenBot, onOpenSettings, onNotice } = given;
  const tools = useMemo(
    () => ({ bots, mainBot, keeper, chooseBot, onOpenBot, onOpenSettings, onNotice }),
    [bots, mainBot, keeper, chooseBot, onOpenBot, onOpenSettings, onNotice],
  );
  const meetings = useMeetingPlace({ item, tools, onHome });
  const { place } = meetings;
  const now = useLiveNow(keeper);
  const live = place.page === 'live' ? now.live : null;
  return (
    <ToolsContext value={tools}>
      <div className="calm-if-asked h-full bg-page text-option wrap-anywhere text-text [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-pink-soft">
        <div key={place.page} className="h-full overflow-auto overscroll-contain">
          {live && <LiveView now={now} live={live} meetings={meetings} />}
          {place.page === 'notes' && <NotesPage key={place.id} place={place} onHome={meetings.goHome} />}
          {place.page !== 'notes' && !live && <HomeView meetings={meetings} />}
        </div>
      </div>
    </ToolsContext>
  );
}

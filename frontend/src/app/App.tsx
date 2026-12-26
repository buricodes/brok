import { ContextMenuLayer } from '@/components/contextMenu/ContextMenu.tsx';
import { useStore } from '@/lib/Store.ts';
import { WindowActionsProvider } from '@/lib/windowActions.ts';
import { windowActions } from './actions/windowActions.ts';
import { ChatPlace } from './layout/ChatPlace.tsx';
import { DialogLayer } from './layout/DialogLayer.tsx';
import { MenuLayer } from './layout/MenuLayer.tsx';
import { NoteLayer } from './layout/NoteLayer.tsx';
import { OwnFinder, OwnShortcuts, OwnTakeOver, OwnWelcome } from './layout/overlays.tsx';
import { OwnSidebar } from './layout/OwnSidebar.tsx';
import { OwnSidePanel } from './layout/OwnSidePanel.tsx';
import { OwnTopBar } from './layout/OwnTopBar.tsx';
import { useWindowKeys } from './layout/useWindowKeys.ts';
import { Part } from './Part.tsx';
import { PlaceLayer } from './places/PlaceLayer.tsx';
import { Providers } from './Providers.tsx';
import { MoreButton } from './rightClick/MoreButton.tsx';
import { useRightClick } from './rightClick/useRightClick.ts';
import { welcomeStore } from './state/overlays.ts';

export const App = () => (
  <Providers>
    <WindowActionsProvider value={windowActions}>
      <Window />
    </WindowActionsProvider>
  </Providers>
);

function Window() {
  const welcome = useStore(welcomeStore);
  useWindowKeys();
  useRightClick();
  return (
    <>
      <div id="app" className="window-grid" inert={!!welcome && !welcome.isLeaving}>
        <Part name="The sidebar">
          <OwnSidebar />
        </Part>
        <main className="relative flex min-h-0 min-w-0 flex-col">
          <Part name="The top bar">
            <OwnTopBar />
          </Part>
          <ChatPlace />
          <PlaceLayer />
        </main>
        <OwnSidePanel />
      </div>
      <MenuLayer />
      <DialogLayer />
      <NoteLayer />
      <OwnTakeOver />
      <OwnFinder />
      <OwnShortcuts />
      <OwnWelcome />
      <MoreButton />
      <ContextMenuLayer />
    </>
  );
}

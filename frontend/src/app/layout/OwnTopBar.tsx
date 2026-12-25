import { useMemo } from 'react';
import { TopBar } from '@/features/topbar/index.ts';
import { useStore } from '@/lib/Store.ts';
import { toggleBotMenu } from '../actions/menus.tsx';
import { openPlace } from '../actions/places.ts';
import { chatStore } from '../state/chatStore.ts';
import { placeStore, type PlaceName } from '../state/place.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { chatBotOf, team } from '../state/team.ts';

const FRAMES: PlaceName[] = ['inbox', 'day', 'brain'];

function frameOf(name: PlaceName) {
  if (name === 'chat') return 'chat';
  return FRAMES.includes(name) ? 'frame' : 'page';
}

export function OwnTopBar() {
  const { agents, main, live } = useStore(team);
  const { botId, arrival } = useStore(chatStore);
  const { name } = useStore(placeStore);
  useStore(sidePanel);
  const bot = useMemo(() => {
    const opened = agents.find(({ id }) => id === botId);
    return opened ? chatBotOf(opened) : null;
  }, [agents, botId]);
  return (
    <TopBar
      news={{
        ...{ bot, mainBot: main, isLive: live.includes(botId), arrival },
        ...{ place: frameOf(name), side: sidePanel.openTab },
      }}
      onName={toggleBotMenu}
      onBrain={() => openPlace('brain')}
      onSide={sidePanel.toggle}
    />
  );
}

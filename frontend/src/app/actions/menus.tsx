import { AccountMenu, AddMenu, BotMenu, ModelMenu } from '@/features/menus/index.ts';
import { useStore } from '@/lib/Store.ts';
import { account } from '../state/account.ts';
import { chatStore } from '../state/chatStore.ts';
import { menuStore } from '../state/menu.ts';
import { messageBox } from '../state/messageBox.ts';
import { attempt, note } from '../state/note.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { chooseModel, openedBot, startFresh } from './chat.ts';
import { addFiles, addFolders, canPickFolders, showArea } from './files.ts';
import { openLook, openWelcome, toggleShortcuts } from './overlays.ts';
import { openPlace } from './places.ts';
import { openSettings } from './settings.ts';

function OwnAccountMenu() {
  const { name, percent, setUpLeft } = useStore(account);
  return (
    <AccountMenu
      news={{ name: name || 'Claude account', percent, left: setUpLeft.length }}
      onFinishSetUp={() => void attempt(() => openWelcome(setUpLeft[0]))}
      onMobile={() => note('Brok for your phone is coming soon')}
      onAbout={() => openPlace('about')}
      onLook={openLook}
      onSettings={openSettings}
      onShortcuts={toggleShortcuts}
    />
  );
}

export function toggleAccountMenu(anchor: Element) {
  menuStore.toggle(anchor, <OwnAccountMenu />);
  void account.loadSetUpLeft();
  void account.loadAccount();
}

export function toggleBotMenu(anchor: Element) {
  const bot = openedBot();
  if (!bot) return;
  const { id: agentId, name, room } = bot;
  menuStore.toggle(
    anchor,
    <BotMenu
      name={name}
      isRoom={room}
      onComputer={() => sidePanel.toggle('computer')}
      onTasks={() => openPlace('tasks', { agentId })}
      onRoutines={() => openPlace('routines', { agentId })}
      onAbout={() => sidePanel.toggle('info')}
      onFresh={() => void attempt(() => startFresh(agentId))}
    />,
    'center',
  );
}

export function toggleModelMenu(anchor: Element) {
  const { model } = chatStore.state;
  const bot = openedBot();
  if (!model || !bot) return;
  const { brain, names, quick } = model;
  menuStore.toggle(
    anchor,
    <ModelMenu
      botName={bot.name}
      models={names}
      chosen={quick ?? ''}
      other={{ name: brain.name, where: brain.where ?? '' }}
      onChoose={name => void attempt(() => chooseModel(name))}
      onMore={() => openSettings('models')}
    />,
    'right',
  );
}

export function openModelChoice() {
  const button = document.getElementById('modelBtn');
  if (button?.offsetParent) toggleModelMenu(button);
  else openSettings('models');
}

export const toggleAddMenu = (anchor: Element) =>
  menuStore.toggle(
    anchor,
    <AddMenu
      onAddFiles={addFiles}
      onAddFolder={canPickFolders() ? addFolders : undefined}
      onPointAt={() => void messageBox.pointAt()}
      onShowArea={showArea}
    />,
  );

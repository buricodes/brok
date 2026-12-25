import { BrainPage } from '@/features/brain/index.ts';
import { DayPage } from '@/features/day/index.ts';
import { InboxPage } from '@/features/inbox/index.ts';
import { showChat } from '../actions/chat.ts';
import { foldAway } from '../actions/foldAway.ts';
import { inboxMenu } from '../state/inboxMenu.ts';
import { team } from '../state/team.ts';
import type { PlaceProps } from './placeProps.ts';

const openKnownChat = (botId: string) => {
  if (team.find(botId)) showChat(botId);
};

export const InboxPlace = ({ options }: PlaceProps) => (
  <InboxPage wanted={options.item} onMenu={inboxMenu.offer} onOpenChat={openKnownChat} foldAway={foldAway} />
);

export const DayPlace = ({ options }: PlaceProps) => (
  <DayPage view={options.view === 'week' ? 'week' : 'day'} onOpenChat={openKnownChat} />
);

export const BrainPlace = () => <BrainPage />;

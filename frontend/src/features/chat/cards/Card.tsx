import { memo, type ComponentType } from 'react';
import type { ChatRow } from '@shared/chat.ts';
import type { ChatAround } from '../chat.ts';
import { ReminderCard } from './askagain/ReminderCard.tsx';
import { FilmCard } from './film/FilmCard.tsx';
import { PageCard } from './page/PageCard.tsx';
import { WatchAsk } from './watch/WatchAsk.tsx';
import { WatchChange } from './watch/WatchChange.tsx';
import { MailCard } from './mail/MailCard.tsx';
import { BillsCard } from './bills/BillsCard.tsx';
import { SpamCard } from './spam/SpamCard.tsx';
import { MacCard } from './MacCard.tsx';
import { TalkCard } from './talk/TalkCard.tsx';
import { PlacesCard } from './places/PlacesCard.tsx';
import { PlanCard } from './plan/PlanCard.tsx';
import { WeatherCard } from './weather/WeatherCard.tsx';
import { TeamCard } from './team/TeamCard.tsx';
import { SpaceCard } from './space/SpaceCard.tsx';
import { FreelyCard } from './work/FreelyCard.tsx';
import { WorkCard } from './work/WorkCard.tsx';
import { NewsCard } from './news/NewsCard.tsx';
import { PostCard } from './post/PostCard.tsx';
import { PullCard } from './pullWatch/PullCard.tsx';
import { XMessageCard } from './xMessage/XMessageCard.tsx';
import { AppCard } from './app/AppCard.tsx';
import { ApprovalCard } from './approval/ApprovalCard.tsx';
import { FileChangeCard } from './google/FileChangeCard.tsx';
import { LoginCard } from './login/LoginCard.tsx';
import { TrickCard } from './trick/TrickCard.tsx';
import { AttachmentCard } from './AttachmentCard.tsx';
import { FormCard } from './simple/FormCard.tsx';
import { HandOffCard } from './simple/HandOffCard.tsx';
import { QuestionCard } from './simple/QuestionCard.tsx';
import { SecretCard } from './simple/SecretCard.tsx';
import { TextDraftCard } from './simple/TextDraftCard.tsx';

export interface CardProps {
  row: ChatRow;
  around: ChatAround;
}

const CARDS: Record<string, ComponentType<CardProps>> = {
  'film-card': FilmCard,
  'page-card': PageCard,
  'ask-again': ReminderCard,
  'watch-ask': WatchAsk,
  'watch-change': WatchChange,
  'mail-card': MailCard,
  'bills-card': BillsCard,
  'spam-card': SpamCard,
  'mac-card': MacCard,
  'talk-card': TalkCard,
  'places-card': PlacesCard,
  'weather-card': WeatherCard,
  'plan-card': PlanCard,
  'team-card': TeamCard,
  'space-card': SpaceCard,
  'news-card': NewsCard,
  'work-card': WorkCard,
  'freely-card': FreelyCard,
  'x-card': PostCard,
  'x-message': XMessageCard,
  'pull-watch': PullCard,
  'auto-review-approval': ApprovalCard,
  'app-ask': AppCard,
  'login-ask': LoginCard,
  'gfile-change': FileChangeCard,
  trick: TrickCard,
  'hand-off': HandOffCard,
  widget: QuestionCard,
  'user-form': FormCard,
  'secret-request': SecretCard,
  'imessage-draft': TextDraftCard,
  attachment: AttachmentCard,
};

function typeOf({ b }: ChatRow) {
  if (b.kind !== 'send-message') return '';
  return b.boxRequestId ? 'hand-off' : (b.message?.type ?? '');
}
export const hasCard = (row: ChatRow) => Object.hasOwn(CARDS, typeOf(row));

export const Card = memo(function Card(props: CardProps) {
  const Kind = CARDS[typeOf(props.row)];
  return Kind && <Kind {...props} />;
});

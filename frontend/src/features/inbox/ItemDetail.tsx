import type { InboxBots } from '@shared/inbox.ts';
import { MessageText } from './MessageText.tsx';
import { DetailActions } from './DetailActions.tsx';
import { DetailHeader } from './DetailHeader.tsx';
import { headingOf, type Entry } from './entries.ts';
import { ReplyBox } from './ReplyBox.tsx';
import { Tags } from './Tags.tsx';
import type { InboxView } from './useInboxView.ts';

export interface ItemDetailProps {
  entry: Entry;
  team: InboxBots | undefined;
  view: InboxView;
  onOpenChat: (botId: string) => void;
}

export function ItemDetail(props: ItemDetailProps) {
  const { entry } = props;
  return (
    <div className="mx-auto max-w-680 animate-detail-in px-36 pt-28 pb-40 motion-reduce:animate-none">
      <DetailHeader {...props} />
      <h2 className="m-0 mt-22 mb-8 text-page-title leading-27 font-semibold text-balance">
        {headingOf(entry)}
      </h2>
      <Tags entry={entry} />
      <div className="text-control leading-22 text-reading">
        <MessageText>{entry.message}</MessageText>
      </div>
      <DetailActions {...props} />
      {entry.need?.kind !== 'approval' && <ReplyBox entry={entry} />}
    </div>
  );
}

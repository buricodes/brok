import type { PostCard } from '@shared/postCard.ts';
import type { ChatBot } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { Actions, Fault, SmallNote } from '../shared/CardWords.tsx';
import { UndoClock } from '../shared/UndoClock.tsx';
import { NoteBox, NoteFrame } from './NoteBox.tsx';
import { closedNote, openNote } from './postNotes.ts';
import { plannedTime } from './postTimes.ts';
import { kindOf, timePhrase } from './postWords.ts';
import { TimeChoices } from './TimeChoices.tsx';
import type { PostTools } from './usePost.ts';

interface PostFooterProps {
  tools: PostTools;
  card: PostCard;
  bot: ChatBot;
  isList: boolean;
}

export function PostFooter(props: PostFooterProps) {
  const { tools, bot, isList } = props;
  const { item, state } = tools;
  if (item.status === 'wait') return <LastChance key={item.at} tools={tools} />;
  const isOpen = item.status === 'edit';
  const note = isOpen ? openNote(item, { bot, state, isList }) : closedNote(item, bot.name);
  return note ? <NoteBox key={note.id} note={note} tools={tools} /> : <ReadyToPost {...props} />;
}

const LastChance = ({ tools }: { tools: PostTools }) => (
  <NoteFrame title={`Posting your ${kindOf(tools.item)}`} words="You have ten seconds to change your mind.">
    <UndoClock endsAt={tools.item.at ?? 0} waitMs={tools.item.waitMs ?? 0} />
    <Actions>
      <CardButton onClick={() => tools.press('undo')} disabled={tools.isBusy('undo')}>
        Undo
      </CardButton>
    </Actions>
  </NoteFrame>
);

function ReadyToPost({ tools, card, bot, isList }: PostFooterProps) {
  const { item, state, press, isBusy } = tools;
  const { isLater, isPastFault } = state;
  const at = plannedTime(state, card);
  const from = bot.postName ? `Goes out from @${bot.postName}. ` : '';
  return (
    <>
      {item.fault && !isPastFault && <Fault>{item.fault.text}</Fault>}
      {isLater && <TimeChoices card={card} tools={tools} />}
      <Actions>
        <CardButton look="primary" onClick={() => press('send')} disabled={isBusy('send')}>
          {isLater && at ? `Post ${timePhrase(at)}` : `Post ${kindOf(item)}`}
        </CardButton>
        {isList && !isLater && (
          <CardButton onClick={() => press('skip')} disabled={isBusy('skip')}>
            Skip
          </CardButton>
        )}
        <CardButton onClick={() => press('late')}>{isLater ? 'Cancel' : 'Post later'}</CardButton>
        {item.to && <CardLink onClick={() => press('show')}>Show the post</CardLink>}
        <CardLink onClick={() => press('ask')} disabled={isBusy('ask')}>
          {`Ask ${bot.name} to change it`}
        </CardLink>
      </Actions>
      {!isList && <SmallNote className="mt-10">{`${from}Nothing is posted until you press Post.`}</SmallNote>}
    </>
  );
}

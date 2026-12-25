import type { AnsweredPost, PostItem } from '@shared/postCard.ts';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../../chat.ts';
import { ClipPicture } from './ClipPicture.tsx';
import { OwnPicture, PersonLine, PostRow, TheirPicture } from './Person.tsx';
import { ageOf, shortNumber } from './postWords.ts';

const Words = ({ isCut, children }: { isCut?: boolean; children: string }) => (
  <div
    className={cn('mt-1 text-body text-pretty wrap-anywhere whitespace-pre-wrap', isCut && 'line-clamp-7')}
  >
    {children}
  </div>
);

export const OwnLine = ({ bot }: Pick<ChatAround, 'bot'>) => (
  <PersonLine name="You" note={bot.postName ? `@${bot.postName}` : ''} />
);

export const Answered = ({ to }: { to: AnsweredPost }) => (
  <PostRow isConnected picture={<TheirPicture to={to} />}>
    <PersonLine name={to.name} note={`@${to.handle}${to.at ? ` · ${ageOf(to.at)}` : ''}`} />
    <Words isCut>{to.text}</Words>
    {(to.views > 0 || to.replies > 0) && (
      <div className="mt-6 flex gap-16 text-note text-axis tabular-nums">
        {to.replies > 0 && (
          <span>{`${shortNumber(to.replies)} ${to.replies === 1 ? 'reply' : 'replies'}`}</span>
        )}
        {to.views > 0 && <span>{`${shortNumber(to.views)} views`}</span>}
      </div>
    )}
  </PostRow>
);

interface PostedProps {
  item: PostItem;
  around: ChatAround;
}

export const Posted = ({ item, around }: PostedProps) =>
  item.posts.map((post, place) => (
    <PostRow
      key={post.id}
      isConnected={place < item.posts.length - 1}
      flyPlace={place}
      picture={<OwnPicture userName={around.userName} />}
    >
      {place === 0 && <OwnLine bot={around.bot} />}
      <Words>{post.text}</Words>
      <ClipPicture clip={item.clips.find(({ path }) => path === post.clip)} isSmall />
    </PostRow>
  ));

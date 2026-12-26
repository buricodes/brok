import { REACTIONS, type Emoji } from '@shared/reactions.ts';
import { TeamFace, type TeamMate } from '@/components/TeamFace.tsx';

const CHIP =
  'absolute -top-5 inline-flex h-26 animate-reaction-land items-center gap-5 rounded-pill bg-chip px-8 text-reaction-chip shadow-chip';

const nameOf = (emoji: Emoji) => REACTIONS.find(each => each.emoji === emoji)?.name ?? '';

export const OwnReaction = ({ emoji, onRemove }: { emoji: Emoji; onRemove: () => void }) => (
  <div className="relative h-20">
    <button
      key={emoji}
      type="button"
      onClick={onRemove}
      title="Take it away"
      aria-label={`You reacted: ${nameOf(emoji)}. Take it away`}
      className={`${CHIP} start-12 active:scale-96`}
    >
      {emoji}
    </button>
  </div>
);

interface BotReactionProps {
  emoji: Emoji;
  bot: TeamMate;
  mainBot: string;
}

export const BotReaction = ({ emoji, bot, mainBot }: BotReactionProps) => (
  <div className="relative h-22 self-stretch">
    <span
      role="img"
      title={`${bot.name} reacted`}
      aria-label={`${bot.name} reacted: ${nameOf(emoji)}`}
      className={`${CHIP} end-12`}
    >
      <TeamFace mate={bot} mainBot={mainBot} size={15} isStill />
      {emoji}
    </span>
  </div>
);

import { TeamFace } from '@/components/TeamFace.tsx';
import type { ChatBot } from '../chat.ts';
import { useChatTools } from '../chatTools.ts';
import { INTERVIEW_WORDS } from '../interview.ts';

const FOR_THE_MAIN_BOT = [
  INTERVIEW_WORDS,
  'What can you do?',
  'Hire a Bot that finds AI news every morning',
  'Remind me to stretch at 4pm',
  'What did I miss today?',
];
const FOR_A_ROOM = ['Everyone, introduce yourselves', 'Plan my week together'];
const FOR_A_BOT = ['What are you working on?', 'What do you remember about me?', 'Show me your routines'];

function ideasFor(bot: ChatBot, mainBot: string) {
  if (bot.id === mainBot) return FOR_THE_MAIN_BOT;
  return bot.isRoom ? FOR_A_ROOM : FOR_A_BOT;
}

export function EmptyChat({ bot, mainBot }: { bot: ChatBot; mainBot: string }) {
  const { ask } = useChatTools();
  return (
    <div className="grid min-h-empty-chat place-items-center text-center text-text-soft">
      <div>
        <div className="mx-auto size-72">
          <TeamFace mate={bot} mainBot={mainBot} size={72} />
        </div>
        <h2 className="mt-16 mb-4 text-empty-chat font-semibold text-text">{bot.name}</h2>
        <div>{bot.purpose || 'Ask anything, or give me a job.'}</div>
        <div className="mt-20 flex max-w-ideas flex-wrap justify-center gap-8">
          {ideasFor(bot, mainBot).map(idea => (
            <button
              key={idea}
              type="button"
              onClick={() => ask(idea)}
              className="h-34 rounded-pill bg-raised px-14 text-small leading-22 text-text-soft hover:bg-raised-hover hover:text-text"
            >
              {idea}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

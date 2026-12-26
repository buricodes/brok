import { useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/Store.ts';
import { isMention, type ComposerNews, type ComposerTools } from './composer.ts';
import { AddButton, ModelButton, SendButton } from './buttons.tsx';
import { Desk } from './Desk.ts';
import { DropZone } from './drop/DropZone.tsx';
import { FilmChoice } from './FilmChoice.tsx';
import { MicButton } from './dictation/MicButton.tsx';
import { MentionList } from './mentions/MentionList.tsx';
import { Tokens } from './mentions/Tokens.tsx';
import { useMentions } from './mentions/useMentions.ts';
import { WordsField } from './field/WordsField.tsx';
import type { Mention } from './mentions/mentions.ts';
import { ThingList } from './things/ThingList.tsx';

const SAID: Record<string, string> = { listening: 'Listening', polishing: 'Tidying up what you said' };

function placeholderOf(botName: string, mention?: Mention) {
  if (!mention) return `Message ${botName || 'Brok'}`;
  return mention.type === 'bot'
    ? `What should ${mention.name} do?`
    : `What do you need from ${mention.name}?`;
}

export function Composer({ news, tools }: { news: ComposerNews; tools: ComposerTools }) {
  const [desk] = useState(() => new Desk(tools));
  return <MessageBox desk={desk} news={news} />;
}

function MessageBox({ desk, news }: { desk: Desk; news: ComposerNews }) {
  const { tools, dictation } = desk;
  const { bot, isLive, model, films } = news;
  const box = useRef<HTMLTextAreaElement>(null);
  const { hasWords } = useStore(desk);
  const { phase, ghost } = useStore(dictation);
  const things = useStore(tools.shelf)[bot.id] ?? [];
  const isDictating = phase === 'listening' || phase === 'polishing';
  const mentions = things.filter(isMention);
  const hasMessage = hasWords || things.length > mentions.length;
  useMentions(desk, bot, news.team);

  useLayoutEffect(() => {
    if (box.current) return desk.open(box.current);
  }, [desk]);

  return (
    <>
      <DropZone desk={desk} bot={bot} mainBot={news.mainBot} />
      <div className="flex-none pt-8 pb-16">
        <div className="mx-auto max-w-chat px-24">
          <div className="@container relative">
            <MentionList mentions={desk.mentions} mainBot={news.mainBot} />
            <div
              data-composer=""
              data-voice={phase}
              className="flex min-h-44 flex-wrap items-end gap-6 rounded-composer border border-solid border-transparent bg-raised p-8 focus-within:border-line data-[voice=listening]:border-line data-[voice=polishing]:border-line"
            >
              <ThingList desk={desk} things={things} />
              <AddButton
                isDictating={isDictating}
                onPress={anchor => (isDictating ? dictation.cancel() : tools.onAdd(anchor))}
              />
              {mentions.length > 0 && (
                <Tokens mentions={mentions} mainBot={news.mainBot} onRemove={id => desk.things.remove(id)} />
              )}
              <WordsField
                ref={box}
                desk={desk}
                phase={phase}
                ghost={ghost}
                placeholder={placeholderOf(bot.name, mentions.at(-1)?.mention)}
              />
              <ModelButton model={model} onPress={tools.onModel} />
              <MicButton dictation={dictation} phase={phase} />
              <SendButton
                canSend={hasMessage}
                isStop={isLive && !hasMessage && !isDictating}
                onPress={() => void desk.sending.send()}
              />
              <span role="status" className="unseen">
                {SAID[phase]}
              </span>
            </div>
          </div>
          <FilmChoice botName={bot.name} how={films} onChange={tools.onFilmHow} />
        </div>
      </div>
    </>
  );
}

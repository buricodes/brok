import { SideHead } from './SideHead.tsx';
import type { SideActions, SideContent, SideNews } from './sidePanel.ts';
import { Background } from './tabs/Background.tsx';
import { BotScreen, WakingScreen } from './tabs/BotScreen.tsx';
import { Details } from './tabs/Details.tsx';
import { Files } from './tabs/Files.tsx';
import { WaitingFiles } from './tabs/WaitingFiles.tsx';
import { useSideContent } from './useSideContent.ts';

export function SidePanel({ news, ...actions }: SideActions & { news: SideNews }) {
  const content = useSideContent(news);
  return (
    <>
      <SideHead bot={news.bot} mainBot={news.mainBot} tab={news.tab} onTab={actions.onTab} />
      <Body news={news} content={content} actions={actions} />
    </>
  );
}

interface BodyProps {
  news: SideNews;
  content?: SideContent;
  actions: SideActions;
}

function Body({ news, content, actions }: BodyProps) {
  const { bot, mainBot, tab, opening } = news;
  if (content?.opening !== opening) {
    if (tab === 'computer') return <WakingScreen bot={bot} mainBot={mainBot} />;
    if (tab === 'library') return <WaitingFiles />;
  }
  switch (content?.tab) {
    case 'computer':
      return <BotScreen key={content.opening} view={content} {...actions} />;
    case 'library':
      return <Files bot={content.bot} files={content.files} {...actions} />;
    case 'background':
      return <Background bot={content.bot} items={content.items} {...actions} />;
    case 'info':
      return (
        <Details
          key={content.opening}
          bot={content.bot}
          nameNow={bot.name}
          mainBot={mainBot}
          skills={content.skills}
          {...actions}
        />
      );
    default:
      return null;
  }
}

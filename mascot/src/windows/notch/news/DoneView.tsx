import { BrokFace } from '../parts/BrokFace.tsx';
import { Button, MainButton } from '../parts/Button.tsx';
import { NotchFace } from '../parts/NotchFace.tsx';
import { nth } from '../parts/order.ts';
import { DoneSign, Dot } from '../parts/signs.tsx';
import { botOf } from '../state/bots.ts';
import type { Notice } from '../state/types.ts';
import { useNotch } from '../state/useNotch.ts';
import { dismissNotice, openNotice } from './notices.ts';
import { WatchedChange } from './WatchedChange.tsx';

export function DoneView() {
  const { notice, news } = useNotch();
  if (!notice) return null;
  const { botId, botName, kind, title, message, from, to, settingsPage } = notice;
  const isTrick = kind === 'trick';
  const mood = isTrick || settingsPage ? 'stuck' : 'done';
  return (
    <>
      <div className="ears px-14">
        {botId ? (
          <NotchFace bot={botOf(news, botId)} size={22} mood={mood} className="ear" />
        ) : (
          <BrokFace size={22} mood={mood} className="ear" />
        )}
        <span className="ear">
          <NoticeSign notice={notice} />
        </span>
      </div>
      <div className="body flex items-center gap-12 pt-6 pr-16 pb-16 pl-18">
        <div className="in min-w-0 flex-1" style={nth(0)}>
          <div className="text-15 font-semibold tracking-head">{title || botName}</div>
          {kind === 'watch' && to ? (
            <WatchedChange from={from ?? ''} to={to} />
          ) : (
            <div className="mt-2 max-h-34 overflow-hidden text-12 leading-snug text-soft">{message}</div>
          )}
        </div>
        <MainButton className="in" style={nth(1)} onPress={() => openNotice(notice)}>
          {isTrick ? 'See what it said' : 'Open'}
        </MainButton>
        <Button className="in" style={nth(2)} onPress={dismissNotice}>
          {isTrick ? 'Fine' : 'Later'}
        </Button>
      </div>
    </>
  );
}

function NoticeSign({ notice: { settingsPage, kind } }: { notice: Notice }) {
  if (settingsPage || kind === 'trick') return <Dot color="#FFB224" />;
  return kind === 'watch' ? <Dot color="#FF7FBF" /> : <DoneSign />;
}

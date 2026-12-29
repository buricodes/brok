import { BrokFace } from '../parts/BrokFace.tsx';
import { Button, MainButton } from '../parts/Button.tsx';
import { NotchFace } from '../parts/NotchFace.tsx';
import { nth } from '../parts/order.ts';
import { botOf } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { forReading } from '../talk/words.ts';
import { copyNotice, dismissNotice, openNotice } from './notices.ts';

export function AnswerView() {
  const { notice, news } = useNotch();
  if (!notice) return null;
  const { botId, title, about, message } = notice;
  return (
    <div className="answ">
      <div className="hd">
        {botId ? (
          <NotchFace bot={botOf(news, botId)} size={34} mood="done" />
        ) : (
          <BrokFace size={34} mood="done" />
        )}
        <div className="in" style={nth(0)}>
          <b>{title}</b>
          <small>{about}</small>
        </div>
      </div>
      <p className="in" style={nth(1)}>
        {forReading(message ?? '')}
      </p>
      <div className="do in" style={nth(2)}>
        <MainButton onPress={() => openNotice(notice)}>Open chat</MainButton>
        <Button onPress={() => copyNotice(notice)}>Copy</Button>
        <Button onPress={dismissNotice}>Later</Button>
      </div>
    </div>
  );
}

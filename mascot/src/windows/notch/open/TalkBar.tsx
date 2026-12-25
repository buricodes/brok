import { startTalk } from '../conversation/startTalk.ts';
import { Press } from '../parts/Button.tsx';
import { nth } from '../parts/order.ts';
import { startTranslating } from '../translate/translating.ts';

export const TalkBar = ({ place }: { place: number }) => (
  <div className="in flex gap-8" style={nth(place)}>
    <Press className="talkbar" onPress={startTalk}>
      <svg width="14" height="14" viewBox="0 0 14 14">
        <path
          d="M7 1.5v6M4.5 3.5v2M9.5 3.5v2M7 10v2.5"
          stroke="#ff7fbf"
          strokeWidth="1.7"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
      <span className="flex-1">Click to talk to Brok</span>
      <span className="kbd">hold ⌥ to dictate</span>
    </Press>
    <Press className="talkbar w-auto flex-none px-14" onPress={startTranslating}>
      Translate chat
    </Press>
  </div>
);

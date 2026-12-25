import type { ReactNode } from 'react';
import { OnceButton } from '@/components/OnceButton.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { dayAndTime } from '@/lib/clock.ts';
import { useChatTools } from '../chatTools.ts';

export const Notice = ({ children }: { children: ReactNode }) => (
  <div data-notice="" className="py-6 text-center text-label text-text-quiet">
    {children}
  </div>
);

export function EarlierMessages() {
  const { showEarlier } = useChatTools();
  return (
    <Notice>
      <SoftButton onClick={showEarlier}>Show earlier messages</SoftButton>
    </Notice>
  );
}

export const TimeStamp = ({ at }: { at: number }) => (
  <div className="mt-6 w-full py-6 text-center text-label text-text-soft">{dayAndTime(at)}</div>
);

export const Thinking = () => (
  <div className="flex pt-10 pb-2">
    <div className="flex min-h-40 max-w-full cursor-pointer items-center gap-10 rounded-bubble bg-raised px-16 text-small">
      <span className="size-12 animate-turning rounded-half border-[1.5px] border-solid border-ghost-ring border-t-text" />
      <span className="min-w-0 flex-1 truncate text-text-quiet">Thinking</span>
    </div>
  </div>
);

export const WHAT_IS_HAPPENING = "What's happening right now?";

export function StuckNotice({ words }: { words: string }) {
  const { ask, stopStep, stopJob } = useChatTools();
  return (
    <Notice>
      {words}
      <div className="mt-8">
        <SoftButton onClick={() => ask(WHAT_IS_HAPPENING)}>What&apos;s happening?</SoftButton>
        <OnceButton onPress={stopStep}>Stop this step</OnceButton>
        <SoftButton onClick={stopJob} className="text-red">
          Stop the job
        </SoftButton>
      </div>
    </Notice>
  );
}

export function ApproveAll({ requests }: { requests: string[] }) {
  const { answerRequests } = useChatTools();
  return (
    <div className="flex flex-col items-start pt-10 pb-2">
      <div className="flex animate-show-all flex-wrap items-center gap-8 text-option leading-22">
        <span className="me-6 text-text-soft">{`${requests.length} requests are waiting`}</span>
        <OnceButton look="primary" onPress={() => answerRequests(requests, true)}>
          {`Allow all ${requests.length}`}
        </OnceButton>
        <OnceButton onPress={() => answerRequests(requests, false)} className="text-red">
          Deny all
        </OnceButton>
      </div>
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { callBrok } from '@/lib/api.ts';
import { useChatTools } from '../chatTools.ts';

const repliesSchema = z.object({ replies: z.array(z.string()).default([]) });

export function FollowUps({ botId, rowId }: { botId: string; rowId: string }) {
  const { ask } = useChatTools();
  const { data } = useQuery({
    queryKey: ['followups', rowId],
    queryFn: () => callBrok('followups', { agentId: botId, rowId }, repliesSchema),
    staleTime: Infinity,
    gcTime: Infinity,
  });
  if (!data?.replies.length) return null;
  return (
    <div className="mt-6 mb-2 ms-2 flex flex-wrap gap-6">
      {data.replies.map(reply => (
        <button
          key={reply}
          type="button"
          onClick={() => ask(reply)}
          className="follow-up-motion h-30 max-w-full truncate rounded-pill border border-solid border-fill px-12 text-small leading-22 text-text-soft nth-2:delay-40 nth-3:delay-90 hover:bg-fill-faint hover:text-text active:scale-97"
        >
          {reply}
        </button>
      ))}
    </div>
  );
}

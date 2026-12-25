import type { Approval } from '@shared/approval.ts';

const DECISIONS: Record<string, string> = {
  approved: 'Allowed once',
  always: 'Always allowed',
  denied: 'Denied',
  expired: 'Expired',
};

export function DecidedChip({ approval }: { approval: Approval }) {
  const { status = '', command, summary, cardDescription } = approval;
  return (
    <div className="flex flex-col items-start pt-10 pb-2">
      <div
        title={command || summary || ''}
        className="flex min-h-52 w-520 max-w-full cursor-pointer items-center gap-10 rounded-bubble bg-raised px-16 text-small"
      >
        <span className="grid size-22 flex-none place-items-center rounded-half border border-solid border-fill-strong text-text-soft">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-12"
          >
            <path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6z" />
          </svg>
        </span>
        <b className="font-medium">Auto-review</b>
        <span className="min-w-0 flex-1 truncate text-text-quiet">
          {`${DECISIONS[status] ?? status} · ${cardDescription || summary || ''}`}
        </span>
      </div>
    </div>
  );
}

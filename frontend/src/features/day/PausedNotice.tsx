import type { DaySettings } from '@shared/day.ts';
import { PillButton } from './parts/PillButton.tsx';
import type { ReportTools } from './useReport.ts';
import { timeOf } from './words.ts';

export function PausedNotice({ settings: { paused }, tools }: { settings: DaySettings; tools: ReportTools }) {
  if (!paused) return null;
  return (
    <div className="mb-20 flex items-center gap-12 rounded-panel bg-paused-back py-12 ps-16 pe-14 text-day-text text-paused-text">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
        <rect x="3.5" y="2.5" width="3" height="11" rx="1.2" />
        <rect x="9.5" y="2.5" width="3" height="11" rx="1.2" />
      </svg>
      <span>
        <b className="font-semibold text-paused-strong">
          Tracking is paused{paused.until ? ` until ${timeOf(paused.until)}` : ''}.
        </b>{' '}
        Brok is not noting anything. The gap shows as Paused, not as Away.
      </span>
      <span className="flex-1" />
      <PillButton look="main" onClick={() => void tools.change('pause', { paused: null })}>
        Resume now
      </PillButton>
    </div>
  );
}

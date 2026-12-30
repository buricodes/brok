import { ButtonShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { HomeHeading } from './HomeHeading.tsx';

const TITLES = [
  [44, 60, 28],
  [70, 36],
  [38, 26, 58],
];

export const WaitingMeetings = ({ onTryAgain }: { onTryAgain: () => unknown }) => (
  <Waiting what="your meetings" onTryAgain={onTryAgain}>
    <HomeHeading title="Meeting notes">
      <ButtonShape width={128} />
    </HomeHeading>
    <h3 className="m-0 mt-34 text-control font-semibold tracking-section">Earlier</h3>
    {TITLES.map((title, row) => (
      <ShapeRow key={row} row={row}>
        <div className="flex min-h-60 items-center justify-between gap-14 border-b border-rule py-10">
          <div className="min-w-0">
            <div>
              <Words look="title" sizes={title} />
            </div>
            <div className="text-note">
              <Words sizes={[36, 28, 44]} />
            </div>
          </div>
          <Words sizes={[40]} />
        </div>
      </ShapeRow>
    ))}
  </Waiting>
);

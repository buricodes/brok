import { ButtonShape, RoundShape, ShapeRow, SquareShape, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { ListHeader } from '../access/ListHeader.tsx';

const NAMES = [[52], [34, 40], [64]];

export const WaitingLogins = ({ rows }: { rows: number }) => (
  <Waiting what="your logins">
    <ListHeader title="Your logins">
      <ButtonShape width={92} />
    </ListHeader>
    {Array.from({ length: rows }, (_, row) => (
      <ShapeRow key={row} row={row}>
        <div className="flex min-h-64 items-center gap-12 border-b border-rule-faint py-6">
          <SquareShape size={28} />
          <div className="min-w-0 flex-1">
            <div className="text-control">
              <Words look="title" sizes={NAMES[row % NAMES.length] ?? []} />
            </div>
            <div className="text-note">
              <Words sizes={[96]} />
            </div>
          </div>
          <RoundShape size={26} />
          <Words sizes={[34, 24, 26]} />
        </div>
      </ShapeRow>
    ))}
    {!rows && (
      <p className="mt-14">
        <Words sizes={[46, 28, 40, 34, 52]} />
      </p>
    )}
  </Waiting>
);

import { Logo } from '@/components/Logo.tsx';
import { ButtonShape, TrackShape, Words } from '@/components/waiting/shapes.tsx';
import { Shapes } from '@/components/waiting/Waiting.tsx';

export const WaitingAccount = () => (
  <Shapes>
    <div className="flex min-h-56 items-center gap-14 py-9">
      <Logo name="Claude" />
      <div className="min-w-0 flex-1">
        <div>
          <Words look="title" sizes={[40, 34]} />
        </div>
        <div className="text-note">
          <Words sizes={[60, 44]} />
        </div>
      </div>
      <div className="w-170">
        <TrackShape className="h-4" />
        <div className="mt-5 text-note">
          <Words sizes={[24, 48]} />
        </div>
      </div>
      <ButtonShape width={74} />
    </div>
  </Shapes>
);

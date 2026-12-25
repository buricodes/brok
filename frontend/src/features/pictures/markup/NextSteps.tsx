import type { ReactNode } from 'react';
import { SoftButton, type SoftButtonProps } from '@/components/SoftButton.tsx';
import { cn } from '@/lib/cn.ts';
import type { MarkUp, MarkUpState } from './MarkUp.ts';

interface NextStepsProps {
  work: MarkUp;
  state: MarkUpState;
  botName: string;
  needsKey: boolean;
  onAddKey: () => void;
  onClose: () => void;
}

export const NextSteps = (props: NextStepsProps) => (
  <div className="mt-16 grid gap-8">
    {props.state.fault && (
      <Words role="alert" className="text-amber">
        {props.state.fault}
      </Words>
    )}
    <Choices {...props} />
  </div>
);

function Choices({ work, state, botName, needsKey, onAddKey, onClose }: NextStepsProps) {
  const { stage, view, isSending } = state;
  const again = (look?: 'primary') => (
    <Step look={look} onClick={() => void work.again()}>
      Mark it up again
    </Step>
  );
  switch (stage) {
    case 'mark':
      return (
        <>
          {needsKey && (
            <>
              <Words className="text-dim">{`To repaint a picture, ${botName} needs a key for a picture service.`}</Words>
              <Step onClick={onAddKey}>Add a key</Step>
            </>
          )}
          <Step look="primary" disabled={isSending} onClick={() => void work.give()}>
            {isSending ? 'Sending…' : `Give it to ${botName}`}
          </Step>
        </>
      );
    case 'done':
      return (
        <>
          {again('primary')}
          <Step onClick={work.flip}>{view === 'old' ? 'See the new one' : 'Go back to the old one'}</Step>
        </>
      );
    case 'none':
      return (
        <>
          <Step look="primary" onClick={onClose}>
            See the answer
          </Step>
          {again()}
        </>
      );
    case 'busy':
      return <Step onClick={onClose}>Close</Step>;
  }
}

const Step = (props: SoftButtonProps) => <SoftButton className="min-h-40 w-full" {...props} />;

const Words = ({ className, ...rest }: { role?: 'alert'; className: string; children: ReactNode }) => (
  <p className={cn('m-0 text-note text-pretty', className)} {...rest} />
);

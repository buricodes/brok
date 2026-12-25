import { SoftButton } from '@/components/SoftButton.tsx';

export const StoppedScreen = ({ onAgain }: { onAgain: () => void }) => (
  <div role="alert" className="flex flex-wrap items-center gap-12 p-24 text-option text-text-quiet">
    <span>This part of Brok stopped working. Nothing you saved is lost.</span>
    <SoftButton onClick={onAgain}>Try again</SoftButton>
  </div>
);

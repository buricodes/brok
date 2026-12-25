import { SoftButton, type SoftButtonProps } from '@/components/SoftButton.tsx';

export const CardButton = (props: Omit<SoftButtonProps, 'className'>) => (
  <SoftButton className="press-motion enabled:active:scale-96" {...props} />
);

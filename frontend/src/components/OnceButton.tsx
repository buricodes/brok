import { useState } from 'react';
import { SoftButton, type SoftButtonProps } from './SoftButton.tsx';

interface OnceButtonProps extends Omit<SoftButtonProps, 'onClick' | 'disabled'> {
  onPress: () => Promise<boolean>;
}

export function OnceButton({ onPress, ...rest }: OnceButtonProps) {
  const [isPressed, setIsPressed] = useState(false);
  async function press() {
    setIsPressed(true);
    setIsPressed(await onPress());
  }
  return <SoftButton disabled={isPressed} onClick={() => void press()} {...rest} />;
}

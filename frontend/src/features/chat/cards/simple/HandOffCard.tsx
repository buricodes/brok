import { SoftButton } from '@/components/SoftButton.tsx';
import { useChatTools } from '../../chatTools.ts';
import type { CardProps } from '../Card.tsx';
import { CardBox, CardButtons, CardNote, CardText, CardTitle } from './CardBox.tsx';

export function HandOffCard({ row: { b }, around }: CardProps) {
  const isOpen = around.handOff === b.boxRequestId && !b.boxResolution;
  const { openComputer, endHandOff } = useChatTools();
  const end = (isSkipped: boolean) => endHandOff(b.boxRequestId ?? '', isSkipped);
  return (
    <CardBox>
      <CardTitle>Your turn on my computer</CardTitle>
      <CardText>{b.boxInstruction}</CardText>
      {isOpen ? (
        <CardButtons>
          <SoftButton look="primary" onClick={openComputer}>
            Open computer
          </SoftButton>
          <SoftButton onClick={() => end(false)}>I&apos;m done</SoftButton>
          <SoftButton onClick={() => end(true)}>Skip</SoftButton>
        </CardButtons>
      ) : (
        <CardNote>{b.boxResolution === 'dismissed' ? 'Skipped' : 'Handed back'}</CardNote>
      )}
    </CardBox>
  );
}

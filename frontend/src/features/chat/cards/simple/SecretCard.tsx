import { useState, type ReactNode, type SubmitEvent } from 'react';
import { SoftButton } from '@/components/SoftButton.tsx';
import { cn } from '@/lib/cn.ts';
import type { CardProps } from '../Card.tsx';
import {
  CARD_FIELD,
  CARD_FIELD_FOCUS,
  CardBox,
  CardButtons,
  CardForm,
  CardNote,
  CardText,
  CardTitle,
} from './CardBox.tsx';
import { useCardRequest } from './useCardRequest.ts';

export function SecretCard({ row }: CardProps) {
  const { label, description } = row.b.message?.secretRequest ?? {};
  const heading = (
    <>
      <CardTitle>{label}</CardTitle>
      {description && <CardText>{description}</CardText>}
    </>
  );
  if (!row.b.secretProvided) return <SecretForm rowId={row.id} label={label} heading={heading} />;
  return (
    <CardBox>
      {heading}
      <CardNote>Saved privately</CardNote>
    </CardBox>
  );
}

interface SecretFormProps {
  rowId: string;
  label?: string;
  heading: ReactNode;
}

function SecretForm({ rowId, label, heading }: SecretFormProps) {
  const [secret, setSecret] = useState('');
  const request = useCardRequest();

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (secret && (await request('secret', { entryId: rowId, value: secret }))) setSecret('');
  }

  return (
    <CardForm onSubmit={submit}>
      {heading}
      <input
        type="password"
        autoComplete="off"
        aria-label={label}
        placeholder="Paste it here"
        value={secret}
        onChange={event => setSecret(event.target.value)}
        className={cn(CARD_FIELD, CARD_FIELD_FOCUS)}
      />
      <CardButtons className="mt-10">
        <SoftButton type="submit" look="primary">
          Save
        </SoftButton>
      </CardButtons>
      <CardNote className="mt-8">Stored on this computer only; the Bot uses it without seeing it.</CardNote>
    </CardForm>
  );
}

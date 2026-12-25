import { useState, type SubmitEvent } from 'react';
import type { FormFieldRequest, FormRequest } from '@shared/simpleCards.ts';
import { useChatTools } from '../../chatTools.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import type { CardProps } from '../Card.tsx';
import { CardBox, CardButtons, CardForm, CardNote, CardText, CardTitle } from './CardBox.tsx';
import { FormField } from './FormField.tsx';
import { useCardRequest } from './useCardRequest.ts';

const ENDINGS: Record<string, string> = {
  submitted: 'Sent',
  dismissed: 'Dismissed',
  escalated: 'You chose to do this yourself',
  stale: 'No longer needed',
};

export function FormCard({ row, around }: CardProps) {
  const form = row.b.message?.formRequest ?? {};
  const ending = row.b.formResolution;
  if (!ending) return <OpenForm form={form} about={{ agentId: around.bot.id, entryId: row.id }} />;
  return (
    <CardBox>
      <CardTitle>{form.title}</CardTitle>
      <CardNote>{(Object.hasOwn(ENDINGS, ending) && ENDINGS[ending]) || 'Done'}</CardNote>
    </CardBox>
  );
}

function firstValue({ type, options, defaultValue = '' }: FormFieldRequest) {
  if (type === 'checkbox') return defaultValue === 'true' ? 'true' : '';
  if (type !== 'select') return defaultValue;
  const isOffered = options?.some(({ value }) => value === defaultValue);
  return isOffered ? defaultValue : (options?.[0]?.value ?? '');
}
const firstValues = (fields: FormFieldRequest[]) =>
  Object.fromEntries(fields.map(field => [field.id, firstValue(field)]));
const isNeeded = ({ required, label }: FormFieldRequest) => required || label.endsWith('*');
const isSecret = ({ secret, type }: FormFieldRequest) => secret || type === 'password' || type === 'otp';

interface OpenFormProps {
  form: FormRequest;
  about: { agentId: string; entryId: string };
}

function OpenForm({ form: { title, instruction, fields = [] }, about }: OpenFormProps) {
  const { note } = useChatTools();
  const [values, setValues] = useState(() => firstValues(fields));
  const request = useCardRequest();

  function forgetSecrets() {
    const emptied = fields.filter(isSecret).map(({ id }) => [id, '']);
    setValues(now => ({ ...now, ...Object.fromEntries(emptied) }));
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = fields.findIndex(field => isNeeded(field) && !values[field.id]);
    if (missing >= 0) {
      event.currentTarget.querySelectorAll<HTMLElement>('input, textarea, select')[missing]?.focus();
      return note('Fill in the required fields');
    }
    if (await request('form', { ...about, values })) forgetSecrets();
  }

  return (
    <CardForm onSubmit={submit}>
      <CardTitle>{title}</CardTitle>
      {instruction && <CardText>{instruction}</CardText>}
      {fields.map(field => (
        <FormField
          key={field.id}
          field={field}
          value={values[field.id] ?? ''}
          onChange={value => setValues(now => ({ ...now, [field.id]: value }))}
        />
      ))}
      <CardButtons className="mt-14">
        <SoftButton type="submit" look="primary">
          Send
        </SoftButton>
        <SoftButton onClick={() => request('form-dismiss', about)}>Dismiss</SoftButton>
      </CardButtons>
      <CardNote className="mt-8">Hidden fields go straight to Brok; the Bot never sees them.</CardNote>
    </CardForm>
  );
}

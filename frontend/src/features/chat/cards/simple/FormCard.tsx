import { useState, type SubmitEvent } from 'react';
import type { FormFieldRequest, FormRequest } from '@shared/simpleCards.ts';
import { useChatTools } from '../../chatTools.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import type { CardProps } from '../Card.tsx';
import { CardBox, CardButtons, CardNote, CardRow, CardTitle } from './CardBox.tsx';
import { cn } from '@/lib/cn.ts';
import { CardLink } from '../shared/CardLink.tsx';
import { OutsidePhoto } from '../shared/OutsidePhoto.tsx';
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

function OpenForm({
  form: { title = 'Details', instruction, picture, button, fields = [] },
  about,
}: OpenFormProps) {
  const { note } = useChatTools();
  const [values, setValues] = useState(() => firstValues(fields));
  const request = useCardRequest();
  const isFilledIn = fields.some(({ source }) => source);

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
    <CardRow>
      <form onSubmit={submit} className="@container w-full max-w-form">
        <h4 className="m-0 text-lead font-normal wrap-anywhere">{title}</h4>
        {instruction && <p className="m-0 mt-2 text-control whitespace-pre-wrap text-dim">{instruction}</p>}
        <div className={cn('mt-12 grid gap-x-26 gap-y-14', picture && '@photo:grid-cols-form')}>
          <OutsidePhoto
            address={picture}
            name={title}
            isLarge
            className="h-180 w-full rounded-menu @photo:h-240"
          />
          <div className="min-w-0">
            {fields.map((field, place) => (
              <FormField
                key={field.id}
                field={field}
                place={place}
                value={values[field.id] ?? ''}
                isUnchanged={values[field.id] === field.defaultValue}
                onChange={value => setValues(now => ({ ...now, [field.id]: value }))}
              />
            ))}
          </div>
        </div>
        <CardButtons className="mt-16 items-center">
          <SoftButton type="submit" look="primary" className="h-auto min-h-32 whitespace-normal py-6">
            {button || 'Send'}
          </SoftButton>
          <CardLink
            onClick={() => void request('form-dismiss', isFilledIn ? { ...about, escalate: true } : about)}
          >
            {isFilledIn ? 'Do it myself' : 'Dismiss'}
          </CardLink>
        </CardButtons>
        {fields.some(isSecret) && (
          <CardNote className="mt-8">Hidden fields go straight to Brok; the Bot never sees them.</CardNote>
        )}
      </form>
    </CardRow>
  );
}

import { useId } from 'react';
import type { FormFieldRequest } from '@shared/simpleCards.ts';
import { cn } from '@/lib/cn.ts';
import { CARD_FIELD, CARD_FIELD_FOCUS } from './CardBox.tsx';

interface FormFieldProps {
  field: FormFieldRequest;
  value: string;
  onChange: (value: string) => void;
}

const OWN_KEYBOARD = ['email', 'tel', 'date'];

function inputType({ secret, type }: FormFieldRequest) {
  if (secret) return 'password';
  return OWN_KEYBOARD.includes(type) ? type : 'text';
}

export function FormField(props: FormFieldProps) {
  const id = useId();
  const { label, required } = props.field;
  return (
    <>
      <label htmlFor={id} className="mt-10 mb-4 block text-label leading-22 text-text-soft">
        {required ? `${label} *` : label}
      </label>
      <Control {...props} id={id} />
    </>
  );
}

function Control({ field, value, onChange, id }: FormFieldProps & { id: string }) {
  const look = cn(CARD_FIELD, CARD_FIELD_FOCUS);
  if (field.type === 'textarea')
    return (
      <textarea
        id={id}
        rows={3}
        placeholder={field.placeholder}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={look}
      />
    );
  if (field.type === 'select')
    return (
      <select id={id} value={value} onChange={event => onChange(event.target.value)} className={CARD_FIELD}>
        {field.options?.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  if (field.type === 'checkbox')
    return (
      <input
        id={id}
        type="checkbox"
        checked={!!value}
        onChange={event => onChange(event.target.checked ? 'true' : '')}
      />
    );
  return (
    <input
      id={id}
      type={inputType(field)}
      placeholder={field.placeholder}
      autoComplete="off"
      value={value}
      onChange={event => onChange(event.target.value)}
      className={look}
    />
  );
}

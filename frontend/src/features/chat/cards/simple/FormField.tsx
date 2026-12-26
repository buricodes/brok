import { useId, type CSSProperties } from 'react';
import type { FormFieldRequest } from '@shared/simpleCards.ts';
import { cn } from '@/lib/cn.ts';

interface FormFieldProps {
  field: FormFieldRequest;
  place: number;
  isUnchanged: boolean;
  value: string;
  onChange: (value: string) => void;
}

const FIELD =
  'min-h-32 w-full min-w-0 rounded-small border-0 bg-transparent px-0 py-5 text-control text-text outline-none focus-visible:shadow-name-focus';
const OWN_KEYBOARD = ['email', 'tel', 'date'];

function inputType({ secret, type }: FormFieldRequest) {
  if (secret) return 'password';
  return OWN_KEYBOARD.includes(type) ? type : 'text';
}

function noteFor({ source, required }: FormFieldRequest, value: string, isUnchanged: boolean) {
  if (value) return (isUnchanged && source) || '';
  return required ? 'Still needed' : 'You can skip it';
}

export function FormField({ place, isUnchanged, ...props }: FormFieldProps) {
  const id = useId();
  const { field, value } = props;
  const { label, required, type, defaultValue } = field;
  const note = type === 'checkbox' || type === 'select' ? '' : noteFor(field, value, isUnchanged);
  return (
    <div
      style={{ '--place': place } as CSSProperties}
      className="grid min-h-40 grid-cols-form-line items-center gap-x-12 border-0 border-t border-solid border-line py-4 text-control first:border-t-0"
    >
      <label htmlFor={id} className="text-dim wrap-anywhere">
        {required ? `${label} *` : label}
      </label>
      <div className={cn('min-w-0', defaultValue && 'motion-safe:animate-form-answer')}>
        <Control {...props} id={id} note={note && `${id}-note`} />
      </div>
      <small id={`${id}-note`} className="max-w-104 text-end text-label text-count wrap-anywhere">
        {note}
      </small>
    </div>
  );
}

interface ControlProps extends Pick<FormFieldProps, 'field' | 'value' | 'onChange'> {
  id: string;
  note: string;
}

function Control({ field, value, onChange, id, note }: ControlProps) {
  const look = cn(FIELD, !value && field.required && 'shadow-form-missing');
  const shared = { id, 'aria-describedby': note || undefined };
  if (field.type === 'textarea')
    return (
      <textarea
        {...shared}
        rows={3}
        placeholder={field.placeholder}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={look}
      />
    );
  if (field.type === 'select')
    return (
      <select
        id={id}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={cn(FIELD, 'bg-page')}
      >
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
      {...shared}
      type={inputType(field)}
      placeholder={field.placeholder}
      autoComplete="off"
      value={value}
      onChange={event => onChange(event.target.value)}
      className={look}
    />
  );
}

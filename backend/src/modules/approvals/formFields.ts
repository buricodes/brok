import type { AskedField, FormField, FormValues } from './types.ts';

const LONGEST_SOURCE = 40;
const TYPES = new Set<unknown>([
  'text',
  'email',
  'password',
  'otp',
  'tel',
  'textarea',
  'checkbox',
  'select',
  'date',
]);

const tidyOption = (option: NonNullable<AskedField['options']>[number]) =>
  typeof option === 'string'
    ? { value: option, label: option }
    : { value: String(option.value), label: String(option.label || option.value) };

export function tidyField(field: AskedField, place: number): FormField {
  const id = String(field.id || field.name || `f${place}`);
  const type = TYPES.has(field.type) ? (field.type as string) : 'text';
  const tidy: FormField = { id, label: String(field.label || id), type };
  if (field.required) tidy.required = true;
  if (field.placeholder) tidy.placeholder = String(field.placeholder);
  if (field.defaultValue != null) tidy.defaultValue = String(field.defaultValue);
  if (type === 'password' || type === 'otp' || field.secret) tidy.secret = true;
  if (tidy.secret) delete tidy.defaultValue;
  if (tidy.defaultValue && field.source) tidy.source = String(field.source).slice(0, LONGEST_SOURCE);
  if (type === 'select') tidy.options = (field.options || []).map(tidyOption);
  return tidy;
}

const isFilled = (value?: string) => value != null && value !== '';

export const outcomesOf = (fields: FormField[], values: FormValues) =>
  fields.map(({ id, secret }) => {
    const value = values[id];
    if (!isFilled(value)) return { id, filled: false };
    return secret ? { id, filled: true } : { id, submittedValue: String(value) };
  });

export function answerForBot(fields: FormField[], values: FormValues) {
  const shown = fields
    .filter(({ id, secret }) => !secret && isFilled(values[id]))
    .map(({ id, label }) => `${label}: ${values[id]}`)
    .join('\n');
  const hidden = fields.filter(({ id, secret }) => secret && values[id]).map(({ label }) => label);
  const note = hidden.length ? `\n(${hidden.join(', ')} provided, hidden)` : '';
  return shown + note || '(submitted, all fields blank)';
}

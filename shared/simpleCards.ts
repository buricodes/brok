export interface Question {
  prompt?: string;
  options?: { label: string; description?: string }[];
  multiSelect?: boolean;
}

export interface FormFieldRequest {
  id: string;
  label: string;
  type: string;
  required?: boolean;
  secret?: boolean;
  placeholder?: string;
  defaultValue?: string;
  options?: { value: string; label: string }[];
}

export interface FormRequest {
  title?: string;
  instruction?: string;
  fields?: FormFieldRequest[];
}

export interface SecretRequest {
  label?: string;
  description?: string;
}

export interface TextDraft {
  body?: string;
  to?: string;
  recipientName?: string;
}

export interface UsageLimit {
  resetAt: number;
  key?: boolean;
  later?: boolean;
  sentAt?: number;
  byKey?: boolean;
}

export interface UpdateNews {
  latest?: string;
  notes?: string;
  url?: string;
  publishedAt?: string | null;
  checkedAt?: number;
  error?: string | null;
  installing?: number;
  toldFor?: string;
}

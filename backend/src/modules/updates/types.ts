import type { UpdateProgress } from '../../../../shared/update.ts';

export interface UpdateNews {
  latest?: string;
  notes?: string;
  url?: string;
  publishedAt?: string | null;
  checkedAt?: number;
  error?: string | null;
  installing?: number;
  stage?: 'download' | 'restart';
  toldFor?: string;
  lastVersion?: string;
  updatedAt?: number;
}

export type Trouble = NonNullable<UpdateProgress['trouble']>;

export class UpdateTrouble extends Error {
  readonly trouble: Trouble;

  constructor(trouble: Trouble) {
    super(`The update stopped: ${trouble}`);
    this.trouble = trouble;
  }
}

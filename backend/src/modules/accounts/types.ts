import type { AccountLimit } from '../../types/data.ts';

export interface KeyAccount {
  id: string;
  label: string | null;
  last4: string;
  addedAt: number;
}

export interface AuthStatus {
  loggedIn: boolean;
  email?: string | null;
  org?: string | null;
  plan?: string | null;
  method?: string | null;
}

export interface PlanLimit {
  label: string;
  percent: number;
  resets: string;
}

export interface AccountRow {
  id: string;
  current: boolean;
  label: string | null;
  usdToday: number;
  limit: AccountLimit | null;
  kind: 'default' | 'legacy' | 'brok' | 'key';
  last4?: string;
  status: AuthStatus;
}

export type KeyUse = 'thinking' | 'voice' | 'pictures' | 'video';

export interface KeyService {
  id: string;
  name: string;
  does: KeyUse[];
  url: string;
}

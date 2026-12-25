import type { RuleLevel } from './rules.ts';

export interface RuleOffer {
  what: { text: string; only?: RuleLevel | '' }[];
  how: RuleLevel[];
  one?: boolean;
}

export interface Approval {
  requestId: string;
  status?: string;
  title?: string;
  summary?: string;
  cardDescription?: string;
  command?: string;
  offer?: RuleOffer;
  rule?: { who: string; does: string; how: RuleLevel } | null;
  ruleGone?: boolean;
}

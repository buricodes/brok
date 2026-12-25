export interface PagePreview {
  title: string;
  text: string;
  host: string;
  pic: string;
  icon: string;
}

export type PullRequestState = 'open' | 'draft' | 'closed' | 'merged';
export interface CheckCount {
  ok: number;
  bad: number;
  busy: number;
  failed: string;
}
export interface ChangedFile {
  path: string;
  add: number;
  del: number;
}
export interface PullRequest {
  title: string;
  state: PullRequestState;
  add: number;
  del: number;
  count: number;
  files: ChangedFile[];
  checks: CheckCount;
}
export interface PullRequestPreview extends PullRequest {
  pr: true;
  repo: string;
  number: number;
}
export type Preview = PagePreview | PullRequestPreview;
export interface KeptPreview {
  at: number;
  v: Preview | null;
}

export interface GitHubCheck {
  conclusion?: string | null;
  state?: string;
  name?: string;
  context?: string;
}
export interface CommandLinePull {
  title: string;
  state: string;
  isDraft: boolean;
  additions: number;
  deletions: number;
  changedFiles: number;
  files?: { path: string; additions: number; deletions: number }[];
  statusCheckRollup?: GitHubCheck[];
}
export interface WebPull {
  title: string;
  state: string;
  merged: boolean;
  draft: boolean;
  additions: number;
  deletions: number;
  changed_files: number;
  head: { sha: string };
}
export interface WebChangedFile {
  filename: string;
  additions: number;
  deletions: number;
}

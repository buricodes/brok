export interface GitHubUser {
  login: string;
  type?: string;
  avatar_url?: string;
}
export interface GitHubPull {
  title: string;
  state: string;
  merged: boolean;
  merged_at: string | null;
  closed_at: string | null;
  draft: boolean;
  changed_files: number;
  mergeable_state?: string;
  head: { sha: string };
  requested_reviewers?: GitHubUser[];
  requested_teams?: { name: string }[];
}
export interface GitHubFile {
  filename: string;
  patch?: string;
}
export interface GitHubRemark {
  id: number;
  user: GitHubUser | null;
  body: string | null;
  created_at?: string;
  submitted_at?: string;
  state?: string;
}
export interface GitHubRepository {
  allow_merge_commit?: boolean;
  allow_squash_merge?: boolean;
  allow_rebase_merge?: boolean;
  permissions?: { push?: boolean };
}
export interface PullReading {
  pull: GitHubPull;
  files: GitHubFile[];
  comments: GitHubRemark[];
  reviews: GitHubRemark[];
  codeComments: GitHubRemark[];
  repository: GitHubRepository;
  viewer: string;
}

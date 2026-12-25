export interface SavedBackup {
  file: string;
  bytes: number;
}

export interface RestoreWish {
  file: unknown;
  pass?: unknown;
  auto?: boolean;
}

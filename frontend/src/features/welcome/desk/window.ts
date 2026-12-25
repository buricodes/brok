export interface TeamMember {
  id: string;
  name: string;
  color: string;
  shape: string;
  purpose?: string;
  isMain: boolean;
}

export interface WelcomeHandle {
  key: (event: KeyboardEvent) => void;
}

export interface Outside {
  mainBot: string;
  hasLights: boolean;
  interview: { title: string; words: string };
  team: () => TeamMember[];
  pickFolders?: () => Promise<string[] | null | undefined>;
  onShowPlace: (page: string | undefined) => Promise<unknown>;
  onTeamChanged: () => Promise<unknown>;
  onSaid: (message: string) => void;
  onLeaving: () => void;
  onGoHome: () => Promise<unknown>;
  onInterview: () => Promise<unknown>;
}

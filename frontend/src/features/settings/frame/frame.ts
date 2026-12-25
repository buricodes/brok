export interface Place {
  id: string;
  name: string;
  group: string;
  drawing: string;
}

export interface SettingName {
  words: string;
  place: string;
}

export interface SettingsFrame {
  visit: number;
  page: string;
  places: Place[];
  settings: SettingName[];
  weekUsed: number;
}

export interface BarItem {
  app?: string;
  identifier?: string;
  title?: string;
  description?: string;
  value?: string;
  x: number;
  w: number;
}
export interface Sound {
  name: string;
  level: number | null;
  muted?: boolean;
}
export interface Music {
  app?: string;
  state: string;
  title?: string;
  artist?: string;
  length?: number;
  at?: number;
  read?: number;
  art?: string;
}
export interface BarNews {
  shown: boolean;
  items: BarItem[];
  menus?: BarItem[];
  x: number;
  y: number;
  height: number;
  menu?: boolean;
  mac?: boolean;
  sound: Sound | null;
  music: Music | null;
  colours?: string[] | null;
}

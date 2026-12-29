export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type PointerMood = 'think' | 'press' | 'type' | 'read' | 'move' | 'ask' | 'explain' | 'done';
export interface PointerSpot {
  x: number;
  y: number;
  label?: string;
  mood?: PointerMood;
  glide?: number;
  from?: { x: number; y: number };
  isLeaving?: boolean;
}
export interface Mark extends Area {
  kind: 'arrow' | 'box' | 'highlight' | 'ring' | 'underline';
  text?: string;
  color?: string;
}
export interface Marking {
  add?: Mark[];
  replace?: boolean;
  clear?: boolean;
  forMs?: number;
}
export interface Picked extends Area {
  done?: boolean;
}

export interface DrawingBridge {
  onTopOffset: (hear: (offset: number) => void) => void;
  onPointer: (hear: (spot: PointerSpot | null) => void) => void;
  onMarks: (hear: (marking: Marking | null) => void) => void;
  onMarksShift: (hear: (by: { dx: number; dy: number }) => void) => void;
  onSelection: (hear: (picked: Picked | null) => void) => void;
  onGlow: (hear: (isOn: boolean) => void) => void;
}

import type { PointerEvent } from 'react';

export const hasMoved = ({ movementX, movementY }: PointerEvent) => !!(movementX || movementY);

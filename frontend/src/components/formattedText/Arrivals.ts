import { createContext } from 'react';

export class Arrivals {
  isQuiet = true;
}

export const ArrivalsContext = createContext(new Arrivals());

import { useState } from 'react';

const keyOf = (name: string) => `brok.${name}`;

export function isPreferred(name: string, startsOn: boolean) {
  const saved = localStorage.getItem(keyOf(name));
  return saved === null ? startsOn : saved === '1';
}

export function usePreference(name: string, startsOn: boolean) {
  const [isOn, setIsOn] = useState(() => isPreferred(name, startsOn));
  function change(next: boolean) {
    localStorage.setItem(keyOf(name), next ? '1' : '0');
    setIsOn(next);
  }
  return [isOn, change] as const;
}

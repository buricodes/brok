import { mascotGet, mascotPost } from '../../lib/notchLink.ts';

export interface MacPermissions {
  microphone?: string;
  accessibility?: string;
  screen?: string;
}
export type Permission = keyof MacPermissions;

const ALL: Permission[] = ['microphone', 'accessibility', 'screen'];

export async function permissions(): Promise<MacPermissions | null> {
  try {
    return (await (await mascotGet('/permissions')).json()) as MacPermissions;
  } catch {
    return null;
  }
}

export const areAllGranted = (found: MacPermissions) => ALL.every(kind => found[kind] === 'granted');
export const isGranted = async (kind: Permission) => (await permissions())?.[kind] === 'granted';
export const openSwitch = (kind: Permission) => mascotPost(`/permissions/open?kind=${kind}`, {});

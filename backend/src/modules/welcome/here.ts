import * as Platform from '../../lib/platform.ts';

export const HERE = Platform.MAC ? 'this Mac' : 'this computer';
export const KEPT = Platform.MAC ? "Kept in your Mac's keychain." : 'Kept on this computer only.';
export const rest = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

import * as Platform from '../../lib/platform.ts';

export const HERE = Platform.MAC ? 'this Mac' : 'this computer';
export const KEPT = Platform.MAC ? "Kept in your Mac's keychain." : 'Kept on this computer only.';

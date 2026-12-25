const STAND_IN = process.env.BROK_GOOGLE_TEST || '';

export const hostAddress = (host: string) => (STAND_IN ? `${STAND_IN}/${host}` : `https://${host}`);

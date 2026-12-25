const PLACE = 'brokCur';

export const lastChat = () => localStorage.getItem(PLACE) ?? '';
export const rememberChat = (botId: string) => localStorage.setItem(PLACE, botId);

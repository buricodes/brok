const typingFor = new Set<string>();

export const typing = (botId: string) => typingFor.has(botId);
export const borrow = (botId: string, isBorrowed: boolean) =>
  isBorrowed ? typingFor.add(botId) : typingFor.delete(botId);

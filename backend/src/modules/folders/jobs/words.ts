export const counted = (amount: number, one: string, many: string) =>
  `${amount} ${amount === 1 ? one : many}`;

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export const numberInWords = (amount: number) => NUMBERS[amount] ?? String(amount);
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const either = (names: string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}` : (names[0] ?? '');
export const quoted = (words: string[]) => either(words.map(word => `“${word}”`));

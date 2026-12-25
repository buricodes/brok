const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const MOST_NAMED = 5;

export const numberWord = (count: number) => NUMBERS[count] || String(count);

export const many = (count: number, word: string) => `${numberWord(count)} ${word}${count === 1 ? '' : 's'}`;

export const namesOf = (names: string[]) =>
  names.length > MOST_NAMED
    ? `${names.slice(0, MOST_NAMED - 1).join(', ')} and ${names.length - MOST_NAMED + 1} more`
    : names.join(', ');

export const isMac = () => /Mac/.test(navigator.platform);

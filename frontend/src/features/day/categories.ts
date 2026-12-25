export interface Category {
  id: string;
  name: string;
  color: string;
}

const OTHER: Category = { id: 'other', name: 'Other', color: '#6b6b6b' };

export const CATEGORIES: Category[] = [
  { id: 'build', name: 'Building', color: '#338ced' },
  { id: 'watch', name: 'Watching', color: '#e76624' },
  { id: 'learn', name: 'Learning', color: '#00a888' },
  { id: 'admin', name: 'Admin', color: '#d28e05' },
  { id: 'talk', name: 'Talking', color: '#9887ef' },
  { id: 'social', name: 'Social', color: '#0aac23' },
  OTHER,
  { id: 'away', name: 'Away', color: '#2c2c30' },
];
export const AT_THE_MAC = CATEGORIES.filter(({ id }) => id !== 'away');

export const categoryOf = (id: string | undefined) =>
  CATEGORIES.find(category => category.id === id) ?? OTHER;
export const minutesIn = (minutes: Record<string, number>, name: string) => minutes[name] ?? 0;

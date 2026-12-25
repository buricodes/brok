export interface TranslatedLine {
  id: string | number;
  side: 'you' | 'them' | 'note';
  en: string;
  text?: string;
}
export interface Translation {
  on: boolean;
  lang?: string;
  items: TranslatedLine[];
}

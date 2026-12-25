export type CodeLook =
  'comment' | 'string' | 'keyword' | 'number' | 'function' | 'property' | 'added' | 'removed';
export type CodePart = [look: CodeLook | '', text: string];

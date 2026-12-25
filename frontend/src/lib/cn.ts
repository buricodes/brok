type ClassName = string | false | null | undefined;

export const cn = (...names: ClassName[]) => names.filter(Boolean).join(' ');

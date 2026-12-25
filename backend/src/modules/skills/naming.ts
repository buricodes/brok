const LONGEST = 60;
const WITHOUT_NAME = 'skill';

export const slug = (name: unknown) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, LONGEST) || WITHOUT_NAME;

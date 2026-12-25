export function objectIn<Written extends object>(answer: string): Partial<Written> {
  try {
    return JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1));
  } catch {
    return {};
  }
}

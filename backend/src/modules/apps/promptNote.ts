import { namesFor } from './access.ts';

export function promptNote(agentId: string) {
  const names = namesFor(agentId);
  const connected = names.length
    ? `Apps the user signed in to and lets you use: ${names.join(', ')}. See what one can do with app_tools, then use it with use_app. `
    : '';
  return `${connected}When a job truly needs an app you cannot open (notes, tasks, payments, designs and so on), ask for it with connect_app instead of asking for keys or sending the user to a website. Ask once, and carry on without it if they say no.`;
}

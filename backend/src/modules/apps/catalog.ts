import type { CatalogApp } from './types.ts';

const STAND_IN = process.env.BROK_APPS_TEST;

const APPS: [id: string, name: string, url: string, words: string][] = [
  ['notion', 'Notion', 'https://mcp.notion.com/mcp', 'notes pages docs wiki'],
  ['linear', 'Linear', 'https://mcp.linear.app/mcp', 'issues tasks bugs projects'],
  ['stripe', 'Stripe', 'https://mcp.stripe.com', 'payments customers invoices money'],
  [
    'zapier',
    'Zapier',
    'https://mcp.zapier.com/api/v1/connect',
    'slack gmail google sheets calendar github hubspot asana figma dropbox thousands more',
  ],
  ['jira', 'Jira', 'https://mcp.atlassian.com/v1/mcp', 'atlassian confluence issues tasks'],
  ['canva', 'Canva', 'https://mcp.canva.com/mcp', 'designs pictures posts'],
  ['todoist', 'Todoist', 'https://ai.todoist.net/mcp', 'tasks to do'],
  ['airtable', 'Airtable', 'https://mcp.airtable.com/mcp', 'tables database'],
  ['monday', 'Monday', 'https://mcp.monday.com/mcp', 'tasks projects boards'],
  ['clickup', 'ClickUp', 'https://mcp.clickup.com/mcp', 'tasks projects docs'],
  ['sentry', 'Sentry', 'https://mcp.sentry.dev/mcp', 'errors crashes'],
  ['vercel', 'Vercel', 'https://mcp.vercel.com', 'deploys websites hosting'],
  ['supabase', 'Supabase', 'https://mcp.supabase.com/mcp', 'database backend'],
  ['neon', 'Neon', 'https://mcp.neon.tech/mcp', 'database postgres'],
  ['posthog', 'PostHog', 'https://mcp.posthog.com/mcp', 'analytics product numbers'],
  ['intercom', 'Intercom', 'https://mcp.intercom.com/mcp', 'customers support chats'],
  ['webflow', 'Webflow', 'https://mcp.webflow.com/mcp', 'websites cms'],
  ['cloudflare', 'Cloudflare', 'https://observability.mcp.cloudflare.com/mcp', 'logs websites workers'],
  ['miro', 'Miro', 'https://mcp.miro.com/', 'whiteboard boards'],
  ['granola', 'Granola', 'https://mcp.granola.ai/mcp', 'meeting notes'],
  ['huggingface', 'Hugging Face', 'https://huggingface.co/mcp?login', 'models datasets ai'],
  ['square', 'Square', 'https://mcp.squareup.com/mcp', 'payments shop orders'],
];

export const CATALOG: CatalogApp[] = APPS.map(([id, name, url, words]) => ({
  id,
  name,
  url: STAND_IN ? `${STAND_IN}/${id}/mcp` : url,
  words,
}));

export const catalogNames = () => CATALOG.map(({ name }) => name).join(', ');

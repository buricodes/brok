import type { Bill, Work } from '@shared/usage.ts';
import { Logo } from '@/components/Logo.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { BILLS_TEXT, BILLS_TITLE } from './billWords.ts';
import { botNamed, isDeleted } from './botNamed.ts';
import { dollars } from './format.ts';
import { WaitingPaid } from './WaitingUsage.tsx';
import { useHasDeepgramKey, usePaid } from './useUsage.ts';

const MOST_NAMES = 4;
const SERVICES: Record<string, string> = {
  anthropic: 'Anthropic',
  google: 'Google Gemini',
  openai: 'OpenAI',
  openrouter: 'OpenRouter',
  groq: 'Groq',
  xai: 'xAI',
};
const placeOf = ({ id }: Bill) => (id === 'plan' ? 0 : id === 'local' ? 2 : 1);

function describe({ id, usd }: Bill) {
  if (id === 'plan') return { title: 'Claude plan', logo: 'Claude', price: 'Included in your plan' };
  if (id === 'local') return { title: 'This computer', logo: 'Ollama', price: 'Free' };
  const service = SERVICES[id.replace('key:', '')] ?? '';
  const price = service === SERVICES.anthropic ? `${dollars(usd)} in 30 days` : `Billed by ${service}`;
  return { title: `${service} key`, logo: service, price };
}

function namesOf(work: Work | undefined, ids: string[]) {
  const names = ids
    .map(id => botNamed(work, id))
    .filter(bot => !isDeleted(bot))
    .map(bot => bot.name);
  if (names.length <= MOST_NAMES) return names.join(', ');
  return `${names.slice(0, MOST_NAMES).join(', ')} and ${names.length - MOST_NAMES} more`;
}

export function WhatYouPay({ work }: { work?: Work }) {
  const { data, error } = usePaid();
  const hasDeepgramKey = useHasDeepgramKey();
  if (!data) return error ? null : <WaitingPaid />;
  const bills = [...data.paid].sort((a, b) => placeOf(a) - placeOf(b));
  return (
    <SettingsSection title={BILLS_TITLE} description={BILLS_TEXT}>
      <div className="mt-6">
        {bills.map(bill => {
          const { title, logo, price } = describe(bill);
          return (
            <SettingRow
              key={bill.id}
              title={title}
              note={namesOf(work, bill.bots)}
              picture={<Logo name={logo} />}
            >
              <span className="tabular-nums">{price}</span>
            </SettingRow>
          );
        })}
        {hasDeepgramKey && (
          <SettingRow
            title="Deepgram key"
            note="Listening and reading aloud"
            picture={<Logo name="Deepgram" />}
          >
            <a href="https://console.deepgram.com" target="_blank" rel="noreferrer" className="text-detail">
              See it on Deepgram
            </a>
          </SettingRow>
        )}
      </div>
    </SettingsSection>
  );
}

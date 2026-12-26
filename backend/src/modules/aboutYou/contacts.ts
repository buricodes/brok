import { AppleApps } from '../mac/index.ts';
import { addLine, lines, writeLine } from './lines.ts';

interface Found {
  label: string;
  value: string;
}

const WORK = /work|arbeit|office|büro/i;

function birthdayInWords(birthday = '') {
  const [day, month] = birthday.split('-').reverse().map(Number);
  if (!day || !month) return '';
  const year = /^\d{4}/.exec(birthday)?.[0];
  const date = new Date(Date.UTC(Number(year ?? 2000), month - 1, day));
  const words = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return year ? `${words} ${year}` : words;
}

function detailsOf({ name = '', phones, emails, addresses, birthday }: AppleApps.Contact): Found[] {
  const work = emails.find(({ label = '' }) => WORK.test(label));
  const own = emails.find(email => email !== work);
  return [
    { label: 'Name', value: name },
    { label: 'Private email', value: own?.value ?? '' },
    { label: 'Work email', value: work?.value ?? '' },
    { label: 'Mobile', value: phones[0]?.value ?? '' },
    { label: 'Birthday', value: birthdayInWords(birthday) },
    { label: 'Home', value: addresses[0] ?? '' },
  ].filter(({ value }) => value);
}

function fillIn({ label, value }: Found) {
  const line = lines().find(known => known.label.toLowerCase() === label.toLowerCase());
  const isNameOnly = label === 'Name' && !!line && value.startsWith(`${line.value} `);
  if (line?.value && !isNameOnly) return false;
  if (line) writeLine(line.id, { value });
  else addLine({ label, value });
  return true;
}

export async function takeFromContacts() {
  const [me] = await AppleApps.askApple<AppleApps.Contact[]>('contacts', { me: true }, 'contacts');
  if (!me)
    throw new Error('Contacts does not know which card is yours. Set it there with Card, Make This My Card.');
  return detailsOf(me).filter(fillIn).length;
}

import type { RowBody } from '@shared/chat.ts';
import { AppLogo } from '@/components/AppLogo.tsx';
import { appLogo } from '@/lib/logos/apps.ts';
import { KIND_WORDS, stepKindOf } from './stepKinds.ts';
import { fileNameOf, firstLine, siteOf, toolWords } from './stepText.ts';

interface StepWordsProps {
  body: RowBody;
  isNow: boolean;
}

export function StepWords({ body, isNow }: StepWordsProps) {
  const kind = stepKindOf(body);
  const { now, before } = KIND_WORDS[kind];
  const verb = isNow ? now : before;
  const { detail = {}, summary = '', name } = body;
  switch (kind) {
    case 'test':
    case 'down':
    case 'install':
    case 'build':
    case 'run':
      return <Verb verb={verb} code={firstLine(detail.cmd || summary)} />;
    case 'edit':
    case 'read':
      return <Verb verb={verb} code={fileNameOf(detail.file || summary)} />;
    case 'search':
      return <Verb verb={`${verb} for`} code={detail.query || summary} />;
    case 'websearch':
      return `${verb} “${(detail.query || summary).slice(0, 80)}”`;
    case 'web':
      return <Visit verb={verb} address={detail.url || summary} name={name} summary={summary} />;
    case 'plan':
      return verb;
    case 'app':
      return <AppStep body={body} isNow={isNow} />;
    default:
      return <Named name={toolWords(name)} more={summary.slice(0, 80)} />;
  }
}

const Verb = ({ verb, code }: { verb: string; code: string }) => (
  <>
    {`${verb} `}
    <code className="font-code text-label leading-[normal] font-normal text-work-command">
      {code.slice(0, 90)}
    </code>
  </>
);

const Named = ({ name, more }: { name: string; more: string }) => (
  <>
    {more ? `${name} ` : name}
    {more && <span className="text-text-faint">{more}</span>}
  </>
);

interface VisitProps {
  verb: string;
  address: string;
  name?: string;
  summary: string;
}

function Visit({ verb, address, name, summary }: VisitProps) {
  const site = siteOf(address);
  return <Named name={`${verb} ${site || toolWords(name)}`} more={site ? '' : summary.slice(0, 60)} />;
}

const logoNameOf = (app: string) => app.toLowerCase().replace(/[^a-z0-9]/g, '');

function AppStep({ body: { detail }, isNow }: StepWordsProps) {
  const { app, act } = detail ?? {};
  if (!app) return 'Looked at your apps';
  const logo = logoNameOf(app);
  return (
    <>
      {appLogo(logo) && (
        <span className="me-6 inline-grid align-[-2px]">
          <AppLogo kind={logo} name={app} size={13} />
        </span>
      )}
      <Named name={app} more={act || (isNow ? 'seeing what it can do' : 'saw what it can do')} />
    </>
  );
}

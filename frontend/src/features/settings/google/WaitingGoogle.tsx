import { ButtonShape, FieldShape, ShapeRow, SquareShape, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { ListHeader } from '../access/ListHeader.tsx';
import { KEY_FIELDS, WhyGoogleKey } from './GoogleKey.tsx';
import { GoogleSteps } from './GoogleSteps.tsx';

const NAMES = [
  [52, 40],
  [36, 58, 24],
  [70, 28],
];

interface WaitingGoogleProps {
  isReady: boolean;
  files: number;
}

export const WaitingGoogle = ({ isReady, files }: WaitingGoogleProps) => (
  <Waiting what="your Google files">{isReady ? <FileShapes files={files} /> : <KeyShapes />}</Waiting>
);

const FileShapes = ({ files }: { files: number }) => (
  <>
    <div className="mt-18 flex min-h-36 items-center">
      <ButtonShape width={148} />
    </div>
    {files > 0 && <ListHeader title="Files you picked" />}
    {Array.from({ length: files }, (_, row) => (
      <ShapeRow key={row} row={row}>
        <div className="flex min-h-64 items-center gap-12 border-b border-rule-faint py-6">
          <SquareShape size={28} />
          <div className="min-w-0 flex-1">
            <div className="text-control">
              <Words look="title" sizes={NAMES[row % NAMES.length] ?? []} />
            </div>
            <div className="text-note">
              <Words sizes={[40, 32]} />
            </div>
          </div>
          <ButtonShape width={146} />
        </div>
      </ShapeRow>
    ))}
  </>
);

const KeyShapes = () => (
  <div inert className="mt-20 max-w-600">
    <WhyGoogleKey />
    <GoogleSteps />
    <div className={KEY_FIELDS}>
      <div className="text-action leading-20 text-dim">
        Client ID
        <FieldShape words={[88, 62]} className="mt-5" />
      </div>
      <div className="text-action leading-20 text-dim">
        Client secret
        <FieldShape words={[52]} className="mt-5" />
      </div>
      <ButtonShape width={55} />
    </div>
  </div>
);

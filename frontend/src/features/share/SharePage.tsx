import type { BotLook } from '@shared/usage.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { BotPackage } from './BotPackage.tsx';
import { ChooseParts } from './ChooseParts.tsx';
import { ComesWith } from './ComesWith.tsx';
import { Buttons, Column, ShareScreen, TwoColumns } from './ShareScreen.tsx';
import { useSharing, type Sharing } from './useSharing.ts';
import { WholeFile } from './WholeFile.tsx';
import { isMac } from './words.ts';

const PACKAGE = 'bssh';

interface SharePageProps {
  bot: BotLook & { purpose: string };
  onSaid: (message: string) => void;
  onTop: () => void;
}

export function SharePage({ bot, onSaid, onTop }: SharePageProps) {
  const sharing = useSharing(bot, onSaid, onTop);
  const { step, file, saved, goTo } = sharing;
  const look = { ...bot, id: PACKAGE };
  const back = () => goTo(saved ? 'saved' : 'choose');

  if (step === 'friend' && file)
    return (
      <ShareScreen
        key="friend"
        title="A friend sent you a Bot"
        note="This is what they see when they open the file."
      >
        <TwoColumns>
          <BotPackage look={{ ...look, name: file.name }} purpose={file.purpose} />
          <Column>
            <ComesWith file={file} />
            <BackToSharing onClick={back} />
          </Column>
        </TwoColumns>
      </ShareScreen>
    );
  if (step === 'read' && file)
    return (
      <ShareScreen key="read" title="What is in the file" note="Every word your friend gets.">
        <WholeFile file={file} />
        <BackToSharing onClick={back} />
      </ShareScreen>
    );
  const isSaved = step === 'saved';
  return (
    <ShareScreen
      key={step}
      title={`Share ${bot.name}`}
      note="One file your friend can open in their own Brok."
    >
      <TwoColumns>
        <BotPackage look={look} purpose={bot.purpose} isShut={isSaved} />
        <Column>{isSaved ? <SavedFile sharing={sharing} /> : <ChooseParts sharing={sharing} />}</Column>
      </TwoColumns>
    </ShareScreen>
  );
}

const BackToSharing = ({ onClick }: { onClick: () => void }) => (
  <Buttons>
    <SoftButton onClick={onClick}>Back to sharing</SoftButton>
  </Buttons>
);

function SavedFile({ sharing: { saved, showFile, look, goTo } }: { sharing: Sharing }) {
  return (
    <>
      <h2 role="status" className="m-0 text-title font-semibold tracking-title text-pretty wrap-anywhere">
        {`${saved?.name} is in your Downloads`}
      </h2>
      <p className="m-0 mt-18 max-w-no-rules text-pretty text-text-soft">
        Send it any way you like. Your friend opens it with Brok, or drops it on the window.
      </p>
      <Buttons>
        <SoftButton look="primary" onClick={showFile}>
          {isMac() ? 'Show in Finder' : 'Show the file'}
        </SoftButton>
        <SoftButton onClick={() => look('friend')}>See what your friend gets</SoftButton>
        <WordButton className="text-muted" onClick={() => goTo('choose')}>
          Back
        </WordButton>
      </Buttons>
    </>
  );
}

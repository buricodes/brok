import { PostButton } from '@/components/PostButton.tsx';
import { useWindowActions } from '@/lib/windowActions.ts';
import { fileAddress, isLocalFile } from '@/lib/fileAddress.ts';
import { throughBrok } from '@/lib/outsidePicture.ts';
import { From } from '../messages/MessageRow.tsx';
import { canPostFile } from '../messages/aboutX.ts';
import type { CardProps } from './Card.tsx';
import { CardRow } from './simple/CardBox.tsx';

export function AttachmentCard({ row: { id, b }, around }: CardProps) {
  const { url = '', name = '', alt = '' } = b.message ?? {};
  const { author } = b;
  return (
    <CardRow>
      {author && (
        <From mate={around.team.find(mate => mate.id === author.id)} mainBot={around.mainBot}>
          {author.name}
        </From>
      )}
      <Attachment place={url} name={name} />
      {alt && alt !== name && <div className="py-6 ps-4 text-start text-label text-text-quiet">{alt}</div>}
      {name && canPostFile(alt, name, around.bot.isRoom) && (
        <div className="-ms-5 mt-2">
          <PostButton
            rowId={id}
            className="post-motion min-h-30 rounded-button px-9 text-note font-medium text-text-soft hover:bg-post-hover hover:text-text active:scale-96"
          />
        </div>
      )}
    </CardRow>
  );
}

const PICTURE = /\.(png|jpe?g|gif|webp|svg)$/i;
const isPicture = (place: string) => PICTURE.test(place) || place.startsWith('data:image/');
const MEDIA = 'block h-auto max-h-420 w-auto max-w-media cursor-zoom-in rounded-bubble';

function Attachment({ place, name }: { place: string; name: string }) {
  const { lookCloser } = useWindowActions();
  const address = fileAddress(place);
  const picture = throughBrok(address);
  const path = isLocalFile(place) ? place : undefined;
  if (isPicture(place) || isPicture(name))
    return (
      <img
        src={picture}
        alt={name}
        data-look={picture}
        onClick={() => lookCloser(picture, 'image', name)}
        className={MEDIA}
      />
    );
  return <video src={address} data-path={path} controls playsInline preload="metadata" className={MEDIA} />;
}

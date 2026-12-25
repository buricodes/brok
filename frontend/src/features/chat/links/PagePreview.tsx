import { useState } from 'react';
import type { WebPage } from '@shared/links.ts';
import { cn } from '@/lib/cn.ts';
import { safeAddress } from '@/lib/safeAddress.ts';

const pictureAddress = (name: string) => `/brok/app/link-picture?k=${encodeURIComponent(name)}`;

interface PagePreviewProps {
  link: string;
  page: WebPage;
  onHide: () => void;
}

export function PagePreview({ link, page: { title, text, host, pic, icon }, onHide }: PagePreviewProps) {
  const [brokenPicture, setBrokenPicture] = useState('');
  const picture = pic && pic !== brokenPicture ? pic : '';
  return (
    <article
      className={cn(
        'grid w-full animate-preview-in items-center gap-12 border-0 border-b border-solid border-rule py-12 motion-reduce:animate-none wide:gap-14',
        picture
          ? 'grid-cols-[92px_minmax(0,1fr)_32px] wide:grid-cols-[132px_minmax(0,1fr)_32px]'
          : 'grid-cols-[minmax(0,1fr)_32px]',
      )}
    >
      {picture && (
        <img
          src={pictureAddress(picture)}
          alt=""
          loading="lazy"
          onError={() => setBrokenPicture(picture)}
          className="h-68 w-92 rounded-submit bg-raised object-cover outline-1 -outline-offset-1 outline-track wide:h-82 wide:w-132"
        />
      )}
      <a
        href={safeAddress(link)}
        target="_blank"
        rel="noreferrer"
        className="group/link block min-w-0 text-inherit no-underline"
      >
        <b className="line-clamp-2 text-control font-semibold wrap-anywhere decoration-text-faint underline-offset-3 group-hover/link:underline">
          {title}
        </b>
        {text && (
          <span className="mt-2 line-clamp-2 text-detail leading-19 wrap-anywhere text-text-soft">
            {text}
          </span>
        )}
        <small className="mt-6 flex items-center gap-7 text-action text-text-soft">
          {icon && <SiteIcon key={icon} name={icon} />}
          <span className="min-w-0 truncate">{host}</span>
        </small>
      </a>
      <button
        type="button"
        aria-label={`Hide the preview of ${host}`}
        onClick={onHide}
        className="grid size-32 place-items-center rounded-half text-text-quiet transition-colors duration-120 ease-[ease] hover:bg-fill hover:text-text"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          aria-hidden="true"
          className="size-14"
        >
          <path d="M7 7l10 10M17 7 7 17" />
        </svg>
      </button>
    </article>
  );
}

function SiteIcon({ name }: { name: string }) {
  const [isBroken, setIsBroken] = useState(false);
  if (isBroken) return null;
  return (
    <img
      src={pictureAddress(name)}
      alt=""
      onError={() => setIsBroken(true)}
      className="size-14 flex-none rounded-mark"
    />
  );
}

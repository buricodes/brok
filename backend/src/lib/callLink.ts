const LINKS = /https:\/\/[^\s<>"')\]]+/g;
const MEET_CODE = /^\/([a-z]{3,4}-[a-z]{4}-[a-z]{3,4})\/?$/;
const ZOOM_ROOM = /^\/(?:j|wc\/join|w)\/(\d{9,12})/;
const TEAMS_ROOM = /^\/(l\/meetup-join|meet)\//;

function isOn(host: string, site: string) {
  return host === site || host.endsWith(`.${site}`);
}

function readLink(link: string) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return '';
  }
  if (url.username || url.password || url.port) return '';
  if (url.hostname === 'meet.google.com' && MEET_CODE.test(url.pathname))
    return `https://meet.google.com${url.pathname}`;
  const [, room] = (isOn(url.hostname, 'zoom.us') && ZOOM_ROOM.exec(url.pathname)) || [];
  if (room) {
    const pass = url.searchParams.get('pwd');
    return `https://app.zoom.us/wc/${room}/join${pass ? `?pwd=${encodeURIComponent(pass)}` : ''}`;
  }
  const isTeams = isOn(url.hostname, 'teams.microsoft.com') || url.hostname === 'teams.live.com';
  return isTeams && TEAMS_ROOM.test(url.pathname) ? url.href : '';
}

export function callLinkIn(...texts: (string | undefined)[]) {
  const links = texts.join('\n').replaceAll('&amp;', '&').match(LINKS) ?? [];
  return (
    links
      .filter(link => !link.endsWith('…'))
      .map(readLink)
      .find(Boolean) ?? ''
  );
}

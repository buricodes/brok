const APPS: [RegExp, string][] = [
  [/^us\.zoom\./, 'Zoom'],
  [/^com\.microsoft\.teams/, 'Teams'],
  [/^com\.apple\.(FaceTime|avconferenced)/, 'FaceTime'],
  [/^com\.tinyspeck\.slackmacgap/, 'Slack'],
  [/^com\.hnc\.Discord/, 'Discord'],
  [/^net\.whatsapp\.WhatsApp/, 'WhatsApp'],
  [/^(com\.cisco\.webex|Cisco-Systems\.Spark)/, 'Webex'],
];
const SITES: [RegExp, string][] = [
  [/^Meet\s*[-–:]|Google Meet/, 'Google Meet'],
  [/Microsoft Teams/, 'Teams'],
  [/Zoom (Meeting|Workplace|Webinar)/i, 'Zoom'],
  [/Whereby/, 'Whereby'],
  [/Webex/, 'Webex'],
  [/Huddle/, 'Slack'],
  [/Jitsi Meet/, 'Jitsi'],
];
const BROWSER =
  /^(com\.google\.Chrome|com\.brave\.Browser|com\.microsoft\.edgemac|company\.thebrowser|org\.mozilla\.firefox|com\.apple\.(Safari|WebKit)|com\.vivaldi|com\.operasoftware|org\.chromium)/;
const MEET_TITLE = /^Meet\s*[-–:]\s*([^|]+?)(?:\s+[-–]\s+[^-–]+)?$/;
const MEET_CODE = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;
const LONGEST_NAME = 80;

export interface Call {
  app: string;
  title: string;
  isSite?: boolean;
}

export function meetingName(windowTitle: string) {
  const name = MEET_TITLE.exec(windowTitle)?.[1]?.trim() || '';
  return MEET_CODE.test(name) ? '' : name.slice(0, LONGEST_NAME);
}

export const isBrowserListening = (bundleIds: string[]) => bundleIds.some(id => BROWSER.test(id));

export function callInApp(bundleIds: string[]): Call | null {
  const found = APPS.find(([pattern]) => bundleIds.some(id => pattern.test(id)));
  return found ? { app: found[1], title: '' } : null;
}

export function callInTitles(titles: string[]): Call | null {
  for (const title of titles) {
    const site = SITES.find(([pattern]) => pattern.test(title));
    if (site) return { app: site[1], title: meetingName(title), isSite: true };
  }
  return null;
}

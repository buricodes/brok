import { Vision } from '../../computers/index.ts';
import type { WantedScreen } from '../../computers/vision.ts';
import { askHands } from '../hands.ts';
import type { Snapshot } from '../types.ts';
import { findSession } from './findSession.ts';
import { readSession } from './readSession.ts';
import { ago, snapshot } from './snapshot.ts';
import { wholeDocument, type OpenDocument } from './wholeDocument.ts';

const LONGEST_TEXT = 60_000;
const SHORTEST_TEXT = 40;
const POINTED_MS = 3000;
const TERMINALS = new Set<string | undefined>([
  'com.apple.Terminal',
  'com.googlecode.iterm2',
  'com.mitchellh.ghostty',
  'dev.warp.Warp-Stable',
  'com.github.wez.wezterm',
  'net.kovidgoyal.kitty',
  'org.alacritty',
  'com.microsoft.VSCode',
  'com.todesktop.230313mzl4w4u92',
  'com.exafunction.windsurf',
  'dev.zed.Zed',
]);

function describeWindow(seen: Snapshot) {
  const when = seen.inFront ? 'in front right now' : `last used ${ago(seen.seenAt)}, Brok is in front now`;
  return [
    `App: ${seen.app} (${when})`,
    seen.title && `Window: ${seen.title}`,
    seen.url && `Web page: ${seen.url}${seen.tabTitle ? ` (${seen.tabTitle})` : ''}`,
    seen.selection && `Selected text:\n${seen.selection}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function describePointing() {
  const pointed = await askHands('pointed', {}, POINTED_MS).catch(() => null);
  const during = (pointed?.during || []).map(
    item => `${item.role.toLowerCase()} "${item.label}" in ${item.app}`,
  );
  if (!during.length) return '';
  return `While the user was speaking, their mouse rested on these, in order. "This", "that" and "here" most likely mean the last one:\n${during.join('\n')}`;
}

async function readTerminal(seen: Snapshot) {
  if (!TERMINALS.has(seen.bundleId)) return '';
  const session = await findSession(seen).catch(() => null);
  if (!session) return '';
  return `${readSession(session.file.file)}\n\n(Working folder: ${session.process.folder})`;
}

function describeUnread(open: OpenDocument | null) {
  if (!open) return '';
  if (open.refused) return `The open file ${open.file} holds passwords or keys, so Brok does not read it.`;
  return open.text?.trim() ? '' : `Open file: ${open.file}${open.tooBig ? ' (too big to read whole)' : ''}`;
}

function readWindow({ text }: Snapshot) {
  const words = text?.trim() || '';
  return words.length > SHORTEST_TEXT ? `Text in the window:\n${words}` : '';
}

async function takeScreenshots(wanted: WantedScreen) {
  try {
    const screens = await Vision.captureWanted(wanted);
    return screens
      .map(({ label, file }) => `Screenshot, ${label}:\n${Vision.imageMarker(file)}`)
      .join('\n\n');
  } catch (error) {
    return `(No screenshot: ${(error as Error).message})`;
  }
}

const describeAccess = ({ needsAccessibility }: Snapshot) =>
  needsAccessibility
    ? '(Brok cannot read windows until the user allows "Brok" in System Settings > Privacy & Security > Accessibility.)'
    : '';

export async function lookHere({
  screenshot = false,
  ...wanted
}: WantedScreen & { screenshot?: boolean } = {}) {
  const seen = await snapshot({ text: true, max: LONGEST_TEXT });
  if (seen.none)
    return 'The notch app has not seen any other app in front yet, so there is nothing to look at. Ask the user what they mean.';
  if (seen.offLimits) return `${seen.app} holds passwords, so Brok does not read it. Tell the user.`;
  const about = [describeWindow(seen), await describePointing(), describeAccess(seen)];
  const session = await readTerminal(seen);
  const open = await wholeDocument(seen.document).catch(() => null);
  const document = open?.text?.trim() && `The whole open document, ${open.file}:\n${open.text.trim()}`;
  const content = document || session || readWindow(seen);
  const parts = [...about, describeUnread(open), content].filter(Boolean);
  if (screenshot || !content) parts.push(await takeScreenshots(wanted));
  return parts.join('\n\n');
}

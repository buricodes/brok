import { askGoogle } from '../request.ts';
import type {
  DocBlock,
  DocBody,
  DocTab,
  GoogleDoc,
  GoogleFile,
  GoogleSlides,
  SlideElement,
  SlideText,
} from '../types.ts';

export interface TextOfFile {
  rev?: string;
  lines: string[];
}

function linesInBlock({ paragraph, table }: DocBlock): string[] {
  const text = paragraph?.elements.map(element => element.textRun?.content || '').join('');
  const cells = (table?.tableRows || []).flatMap(row => row.tableCells);
  const inTable = cells.flatMap(cell => linesInBlocks(cell.content));
  return text === undefined ? inTable : [text.replace(/\n$/, ''), ...inTable];
}
const linesInBlocks = (blocks?: DocBlock[]) => (blocks || []).flatMap(linesInBlock);

const bodiesIn = (tabs?: DocTab[]): (DocBody | undefined)[] =>
  (tabs || []).flatMap(({ documentTab, childTabs }) => [
    ...(documentTab ? [documentTab.body] : []),
    ...bodiesIn(childTabs),
  ]);

const linesInShape = (text?: SlideText) =>
  (text?.textElements || [])
    .map(element => element.textRun?.content || '')
    .join('')
    .split('\n')
    .filter(line => line.trim());

const linesInElements = (elements?: SlideElement[]): string[] =>
  (elements || []).flatMap(({ shape, table, elementGroup }) => {
    const cells = (table?.tableRows || []).flatMap(row => row.tableCells || []);
    return [
      ...linesInShape(shape?.text),
      ...cells.flatMap(cell => linesInShape(cell.text)),
      ...linesInElements(elementGroup?.children),
    ];
  });

async function documentText(file: GoogleFile): Promise<TextOfFile> {
  const document = await askGoogle<GoogleDoc>(file, `/v1/documents/${file.id}?includeTabsContent=true`);
  const bodies = document.tabs ? bodiesIn(document.tabs) : [document.body];
  return { rev: document.revisionId, lines: bodies.flatMap(body => linesInBlocks(body?.content)) };
}

async function slidesText(file: GoogleFile): Promise<TextOfFile> {
  const { revisionId, slides } = await askGoogle<GoogleSlides>(file, `/v1/presentations/${file.id}`);
  const lines = (slides || []).flatMap((slide, index) => [
    `[Slide ${index + 1}]`,
    ...linesInElements(slide.pageElements),
  ]);
  return { rev: revisionId, lines };
}

export const textOf = (file: GoogleFile) => (file.kind === 'doc' ? documentText(file) : slidesText(file));

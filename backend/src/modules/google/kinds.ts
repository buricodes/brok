import type { FileKind, GoogleFile } from './types.ts';

const KIND_OF_TYPE: Record<string, FileKind> = {
  'application/vnd.google-apps.spreadsheet': 'sheet',
  'application/vnd.google-apps.document': 'doc',
  'application/vnd.google-apps.presentation': 'slides',
};
const PLACE = { sheet: 'spreadsheets', doc: 'document', slides: 'presentation' };

export const KIND_NAME = { sheet: 'sheet', doc: 'document', slides: 'slides' };
export const HOST = {
  sheet: 'sheets.googleapis.com',
  doc: 'docs.googleapis.com',
  slides: 'slides.googleapis.com',
};
export const kindOf = (type: string) => KIND_OF_TYPE[type];
export const linkOf = (file: GoogleFile) => `https://docs.google.com/${PLACE[file.kind]}/d/${file.id}/edit`;

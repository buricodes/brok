import http from 'node:http';

export const CLIENT_ID = 'made-up.apps.googleusercontent.com';
export const SHEET = 'sheet-0123456789';
export const DOC = 'document-0123456789';
export const SLIDES = 'slides-0123456789';
const TYPES = {
  [SHEET]: 'application/vnd.google-apps.spreadsheet',
  [DOC]: 'application/vnd.google-apps.document',
  [SLIDES]: 'application/vnd.google-apps.presentation',
};
const FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DOC_ADDRESS = `/docs.googleapis.com/v1/documents/${DOC}`;
const SLIDES_ADDRESS = `/slides.googleapis.com/v1/presentations/${SLIDES}`;
const SHEET_ADDRESS = `/sheets.googleapis.com/v4/spreadsheets/${SHEET}`;

const spot = name => {
  const [, tab, column, row] = /^'(.+)'!([A-Z])(\d+)/.exec(name);
  return { tab, column: column.charCodeAt(0) - 65, row: Number(row) - 1 };
};
const lastSpot = name => spot(name.replace(/![A-Z]+\d+:/, '!'));
const paragraph = text => ({ paragraph: { elements: [{ textRun: { content: `${text}\n` } }] } });
const shape = text => ({ shape: { text: { textElements: [{ textRun: { content: text } }] } } });

export async function startFakeGoogle(port) {
  const google = {
    base: `http://127.0.0.1:${port}`,
    email: 'sam@example.test',
    names: { [SHEET]: 'Costs', [DOC]: 'Plan', [SLIDES]: 'Talk' },
    cells: [
      ['Month', 'Amount'],
      ['October', 10],
      ['Total', '=SUM(B2:B2)'],
    ],
    paragraphs: ['The plan', 'We start in May.', 'We end in June.'],
    slides: [['Welcome'], ['Thank you']],
    revision: 1,
    scope: FILE_SCOPE,
    lasts: 3600,
    access: new Set(),
    renewals: 0,
    refusesRenewal: false,
    missing: new Set(),
    revoked: [],
    writes: [],
    made: 0,
    fails: 0,
  };
  function issue() {
    google.made += 1;
    const token = `made-up-access-${google.made}`;
    google.access.add(token);
    return token;
  }
  function trade(form) {
    if (form.get('grant_type') === 'refresh_token') {
      google.renewals += 1;
      if (google.refusesRenewal) return [400, { error: 'invalid_grant' }];
      return [200, { access_token: issue(), expires_in: google.lasts }];
    }
    google.traded = Object.fromEntries(form);
    return [
      200,
      {
        access_token: issue(),
        refresh_token: 'made-up-refresh',
        expires_in: google.lasts,
        scope: google.scope,
      },
    ];
  }
  const shown = (value, how) => (how === 'FORMATTED_VALUE' && String(value).startsWith('=') ? 'sum' : value);
  function read(range, how) {
    if (!/!/.test(range)) return google.cells.map(row => row.map(value => shown(value, how)));
    const from = spot(range);
    const to = lastSpot(range);
    return google.cells
      .slice(from.row, to.row + 1)
      .map(row => row.slice(from.column, to.column + 1).map(value => shown(value, how)));
  }
  function writeCells({ data, valueInputOption }) {
    google.writes.push({ valueInputOption, data });
    for (const { range, values } of data) {
      const { row, column } = spot(range);
      (google.cells[row] ??= [])[column] = values[0][0];
    }
  }
  function writeText(lines, { requests, writeControl }) {
    google.writes.push({ requests, writeControl });
    if (writeControl?.requiredRevisionId !== String(google.revision)) return false;
    google.revision += 1;
    for (const { replaceAllText, insertText } of requests) {
      if (insertText) lines.push(insertText.text.trim());
      else
        lines.forEach((line, index) => {
          lines[index] = line.replaceAll(replaceAllText.containsText.text, replaceAllText.replaceText);
        });
    }
    return true;
  }
  const server = http.createServer(async (request, response) => {
    let text = '';
    for await (const part of request) text += part;
    const url = new URL(request.url, google.base);
    const send = (status, body) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    const { pathname, searchParams } = url;
    if (pathname === '/oauth2.googleapis.com/token') return send(...trade(new URLSearchParams(text)));
    if (pathname === '/oauth2.googleapis.com/revoke') {
      google.revoked.push(new URLSearchParams(text).get('token'));
      return send(200, {});
    }
    const token = (request.headers.authorization || '').replace('Bearer ', '');
    if (!google.access.has(token)) return send(401, {});
    if (google.fails > 0) {
      google.fails -= 1;
      return send(503, {});
    }
    if (pathname.endsWith('/about')) return send(200, { user: { emailAddress: google.email } });
    const id = /\/drive\/v3\/files\/([^/]+)$/.exec(pathname)?.[1];
    if (id) {
      if (google.missing.has(id) || !TYPES[id]) return send(404, {});
      const modifiedTime = '2026-12-01T10:00:00.000Z';
      return send(200, { id, name: google.names[id], mimeType: TYPES[id], modifiedTime });
    }
    const body = text ? JSON.parse(text) : null;
    if (pathname === '/sheets.googleapis.com/v4/spreadsheets')
      return send(200, { spreadsheetId: 'made-sheet-0123', title: body.properties.title });
    if (pathname === '/docs.googleapis.com/v1/documents')
      return send(200, { documentId: 'made-document-0123', title: body.title });
    if (pathname === `${SHEET_ADDRESS}/values:batchGet`) {
      const how = searchParams.get('valueRenderOption');
      const valueRanges = searchParams.getAll('ranges').map(range => ({ values: read(range, how) }));
      return send(200, { valueRanges });
    }
    if (pathname === `${SHEET_ADDRESS}/values:batchUpdate`) {
      writeCells(body);
      return send(200, {});
    }
    if (pathname === SHEET_ADDRESS)
      return send(200, {
        sheets: [{ properties: { title: 'Sheet1', gridProperties: { rowCount: 50, columnCount: 8 } } }],
      });
    const revisionId = String(google.revision);
    if (pathname === DOC_ADDRESS)
      return send(200, { revisionId, body: { content: google.paragraphs.map(paragraph) } });
    if (pathname === SLIDES_ADDRESS)
      return send(200, {
        revisionId,
        slides: google.slides.map(words => ({ pageElements: words.map(shape) })),
      });
    if (pathname === `${DOC_ADDRESS}:batchUpdate`)
      return writeText(google.paragraphs, body)
        ? send(200, {})
        : send(400, { error: { message: 'The required revision ID does not match.' } });
    send(404, {});
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  google.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return google;
}

import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import { execFileSync } from 'node:child_process';

export function makeCertificate() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-cert-'));
  const key = path.join(folder, 'key.pem');
  const certificate = path.join(folder, 'certificate.pem');
  execFileSync(
    'openssl',
    [
      ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=127.0.0.1'],
      ...['-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', key, '-out', certificate],
    ],
    { stdio: 'ignore' },
  );
  process.on('exit', () => fs.rmSync(folder, { recursive: true, force: true }));
  return { file: certificate, key: fs.readFileSync(key), cert: fs.readFileSync(certificate) };
}

const quoted = text => (text ? `"${text.replace(/["\\]/g, '\\$&')}"` : 'NIL');
const person = ({ name, address }) => {
  const [user, host] = address.split('@');
  return `(${quoted(name)} NIL ${quoted(user)} ${quoted(host)})`;
};
const people = list => (list?.length ? `(${list.map(person).join('')})` : 'NIL');
const envelope = ({ date, subject, from, to, cc, id }) =>
  `(${quoted(date.toUTCString())} ${quoted(subject)} ${people([from])} ${people([from])} ${people([from])} ${people(to)} ${people(cc)} NIL NIL ${quoted(id)})`;
const TEXT_PART = '("TEXT" "PLAIN" ("CHARSET" "utf-8") NIL NIL "7BIT" 10 1 NIL NIL NIL)';
const FILE_PART =
  '("APPLICATION" "PDF" NIL NIL NIL "BASE64" 10 NIL ("ATTACHMENT" ("FILENAME" "plan.pdf")) NIL)';
const structure = mail => (mail.file ? `(${TEXT_PART}${FILE_PART} "MIXED" NIL NIL NIL)` : TEXT_PART);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = number => String(number).padStart(2, '0');
const imapDate = date =>
  `${two(date.getUTCDate())}-${MONTHS[date.getUTCMonth()]}-${date.getUTCFullYear()} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())} +0000`;

function fetched(mail, sequence, wanted) {
  const parts = [`UID ${mail.uid}`];
  if (/ENVELOPE/i.test(wanted)) parts.push(`ENVELOPE ${envelope(mail)}`);
  if (/FLAGS/i.test(wanted)) parts.push(`FLAGS (${mail.seen ? '\\Seen' : ''})`);
  if (/INTERNALDATE/i.test(wanted)) parts.push(`INTERNALDATE "${imapDate(mail.date)}"`);
  if (/BODYSTRUCTURE/i.test(wanted)) parts.push(`BODYSTRUCTURE ${structure(mail)}`);
  const source = /BODY\.PEEK\[\](<0)?/i.exec(wanted);
  if (!source) return `* ${sequence} FETCH (${parts.join(' ')})\r\n`;
  const raw = Buffer.from(mail.raw);
  const name = source[1] ? 'BODY[]<0>' : 'BODY[]';
  return `* ${sequence} FETCH (${parts.join(' ')} ${name} {${raw.length}}\r\n${raw})\r\n`;
}

export async function startImap(port, certificate) {
  const mailbox = {
    password: 'made-up-app-password',
    boxes: { INBOX: [], Sent: [], Drafts: [], Junk: [] },
    searches: [],
    added: [],
    logins: 0,
  };
  const sockets = new Set();
  function answer(socket, session, line, literal) {
    const [, tag, command, rest = ''] = /^(\S+) (UID \S+|\S+) ?([\s\S]*)$/i.exec(line);
    const say = text => socket.write(`${text}\r\n`);
    const done = (words = 'done') => say(`${tag} OK ${words}`);
    const box = () => mailbox.boxes[session.box] ?? [];
    const COMMANDS = {
      CAPABILITY() {
        say('* CAPABILITY IMAP4rev1 SPECIAL-USE UIDPLUS MOVE');
        done();
      },
      LOGIN() {
        mailbox.logins += 1;
        if (!rest.includes(mailbox.password)) return say(`${tag} NO [AUTHENTICATIONFAILED] Wrong password`);
        done();
      },
      LIST() {
        if (rest === '"" ""') {
          say('* LIST (\\Noselect) "/" ""');
          return done();
        }
        say('* LIST (\\HasNoChildren) "/" "INBOX"');
        say('* LIST (\\HasNoChildren \\Sent) "/" "Sent"');
        say('* LIST (\\HasNoChildren \\Drafts) "/" "Drafts"');
        say('* LIST (\\HasNoChildren \\Junk) "/" "Junk"');
        done();
      },
      STATUS() {
        const unseen = mailbox.boxes.INBOX.filter(mail => !mail.seen).length;
        say(`* STATUS INBOX (MESSAGES ${mailbox.boxes.INBOX.length} UNSEEN ${unseen})`);
        done();
      },
      SELECT() {
        session.box = rest.replace(/"/g, '').split(' ')[0];
        say('* FLAGS (\\Seen \\Draft)');
        say(`* ${box().length} EXISTS`);
        say('* OK [UIDVALIDITY 1] ok');
        say('* OK [UIDNEXT 999] ok');
        done(command.toUpperCase() === 'EXAMINE' ? '[READ-ONLY] done' : '[READ-WRITE] done');
      },
      'UID MOVE'() {
        const [uids, to] = rest.replace(/"/g, '').split(' ');
        const moved = box().filter(mail => uids.split(',').includes(String(mail.uid)));
        mailbox.boxes[session.box] = box().filter(mail => !moved.includes(mail));
        mailbox.boxes[to].push(...moved.map(mail => ({ ...mail, uid: mail.uid + 100 })));
        done('[COPYUID 1 1 1] done');
      },
      'UID SEARCH'() {
        mailbox.searches.push(rest);
        const words = [...rest.matchAll(/TEXT "?([\w ]+?)"?(?=[ )]|$)/gi)].map(([, word]) => word);
        const wanted = box()
          .filter(mail => !/UNSEEN/i.test(rest) || !mail.seen)
          .filter(mail => !words.length || words.some(word => mail.raw.includes(word)));
        const id = /MESSAGE-ID "?([^"\s]+)/i.exec(rest)?.[1];
        const hits = id ? box().filter(mail => mailbox.loose || mail.id === id) : wanted;
        say(`* SEARCH ${hits.map(mail => mail.uid).join(' ')}`.trimEnd());
        done();
      },
      FETCH() {
        box().forEach((mail, index) => socket.write(fetched(mail, index + 1, rest)));
        done();
      },
      'UID FETCH'() {
        const uids = rest.split(' ')[0].split(',').map(Number);
        box().forEach((mail, index) => {
          if (uids.includes(mail.uid)) socket.write(fetched(mail, index + 1, rest));
        });
        done();
      },
      APPEND() {
        const [name] = rest.replace(/"/g, '').split(' ');
        mailbox.added.push({ box: name, flags: /\(([^)]*)\)/.exec(rest)?.[1], raw: literal });
        done('[APPENDUID 1 50] done');
      },
      LOGOUT() {
        say('* BYE');
        done();
        socket.end();
      },
    };
    COMMANDS.EXAMINE = COMMANDS.SELECT;
    const run = COMMANDS[command.toUpperCase()];
    if (run) run();
    else done();
  }
  const server = tls.createServer({ key: certificate.key, cert: certificate.cert }, socket => {
    const session = { box: '' };
    let waiting = Buffer.alloc(0);
    let open = null;
    sockets.add(socket);
    socket.on('error', () => {});
    socket.write('* OK ready\r\n');
    socket.on('data', data => {
      waiting = Buffer.concat([waiting, data]);
      for (;;) {
        if (open) {
          if (waiting.length < open.size + 2) return;
          const literal = waiting.subarray(0, open.size).toString();
          waiting = waiting.subarray(open.size + 2);
          answer(socket, session, open.line, literal);
          open = null;
          continue;
        }
        const end = waiting.indexOf('\r\n');
        if (end < 0) return;
        const line = waiting.subarray(0, end).toString();
        waiting = waiting.subarray(end + 2);
        const literal = /^(.*) \{(\d+)\+?\}$/.exec(line);
        if (literal) {
          open = { line: literal[1], size: Number(literal[2]) };
          socket.write('+ go ahead\r\n');
        } else if (line) answer(socket, session, line);
      }
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const close = () => {
    for (const socket of sockets) socket.destroy();
    server.close();
  };
  return Object.assign(mailbox, { close });
}

export async function startSmtp(port) {
  const post = { mode: 'takes', sent: [], tries: 0, logins: [] };
  const server = net.createServer(socket => {
    let letter = null;
    let text = '';
    let envelope = { to: [] };
    post.tries += 1;
    const say = line => socket.write(`${line}\r\n`);
    socket.on('error', () => {});
    if (post.mode === 'drops at the door') return socket.destroy();
    say('220 stand in');
    const hear = line => {
      if (letter) {
        if (line !== '.') return letter.push(line);
        if (post.mode === 'drops after the letter') return socket.destroy();
        post.sent.push({ ...envelope, raw: letter.join('\n') });
        letter = null;
        return say('250 taken');
      }
      if (/^(EHLO|HELO)/i.test(line)) {
        say('250-stand in');
        return say('250 AUTH PLAIN');
      }
      if (/^AUTH/i.test(line)) {
        post.logins.push(line);
        return say(post.mode === 'refuses the password' ? '535 wrong password' : '235 welcome');
      }
      if (/^MAIL FROM/i.test(line)) envelope = { from: /<(.*?)>/.exec(line)[1], to: [] };
      if (/^RCPT TO/i.test(line)) {
        if (post.mode === 'refuses everybody') return say('550 no such person');
        envelope.to.push(/<(.*?)>/.exec(line)[1]);
      }
      if (/^DATA/i.test(line)) {
        letter = [];
        return say('354 go on');
      }
      say(/^QUIT/i.test(line) ? '221 bye' : '250 ok');
    };
    socket.on('data', data => {
      text += data;
      const lines = text.split('\r\n');
      text = lines.pop();
      lines.forEach(hear);
    });
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return Object.assign(post, { close: () => server.close() });
}

export async function startNotch(port, folder) {
  const http = await import('node:http');
  const notch = { asked: [], answers: {}, close: () => server.close() };
  const server = http.createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    notch.asked.push({ address: request.url, body: body ? JSON.parse(body) : null });
    const given = notch.answers[request.url.split('?')[0]] ?? { status: 404, body: {} };
    response.writeHead(given.status ?? 200, { 'content-type': 'application/json' });
    response.end(typeof given.body === 'string' ? given.body : JSON.stringify(given.body));
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  notch.allow = () => fs.writeFileSync(path.join(folder(), 'mascot.token'), 'made-up-token');
  return notch;
}

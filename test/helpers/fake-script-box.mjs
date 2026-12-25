import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';

const answers = [
  [/^info /, 'ready'],
  [/^image ls /, 'image'],
  [/^inspect /, 'true'],
  [/^port \S+ 6080/, '127.0.0.1:6080'],
  [/^port \S+ 9223/, '127.0.0.1:9223'],
];

export const computer = { isOff: false, files: {}, commands: [], run: () => ({ out: '[]' }) };

function copied(command, input) {
  const name = /cat > ~\/\.brok\/(\S+)$/.exec(command)?.[1];
  if (name) computer.files[name] = String(input);
  return Boolean(name);
}

function answer(given, input) {
  const words = given.join(' ');
  if (computer.isOff) return { fails: 1 };
  if (given[0] !== 'exec') return { out: answers.find(([pattern]) => pattern.test(words))?.[1] ?? '' };
  const command = given.at(-1);
  if (copied(command, input)) return {};
  computer.commands.push(command);
  return computer.run();
}

childProcess.execFile = (program, given, options, done) => {
  if (!/docker$/.test(program)) throw new Error(`A test must not start ${program}`);
  let input = '';
  const finish = () => {
    const { out = '', err = '', fails } = answer(given, input);
    done(fails ? Object.assign(new Error('failed'), { code: fails }) : null, out, err);
  };
  if (given.includes('-i')) return { stdin: { on() {}, end: text => ((input = text), finish()) } };
  queueMicrotask(finish);
  return { stdin: { on() {}, end() {} } };
};
syncBuiltinESMExports();

type Check = (given: string[]) => boolean;

const always: Check = () => true;
const without =
  (risky: RegExp): Check =>
  given =>
    !given.some(word => risky.test(word));
const only =
  (allowed: RegExp): Check =>
  given =>
    given.every(word => allowed.test(word));
const isFlag = (word: string) => word.startsWith('-');

const WRITES_OR_RUNS = /^--(ou|ext|textconv|exec)/;
const GIT_READS: Record<string, Check> = {
  status: without(WRITES_OR_RUNS),
  log: without(WRITES_OR_RUNS),
  diff: without(WRITES_OR_RUNS),
  show: without(WRITES_OR_RUNS),
  branch: only(/^(-a|-r|-v|-vv|--all|--remotes|--list|--show-current)$/),
  remote: only(/^(-v|--verbose)$/),
};
const readsGit: Check = ([action = '', ...given]) =>
  Object.hasOwn(GIT_READS, action) && GIT_READS[action]!(given);

const READS: Record<string, Check> = {
  ls: always,
  pwd: always,
  cat: always,
  head: always,
  tail: always,
  wc: always,
  file: without(/^-\w*C|^--c/),
  stat: always,
  du: always,
  df: always,
  find: without(/^-(exec|ok|delete|f)/),
  grep: always,
  egrep: always,
  rg: without(/^--(pre|hostname-bin)/),
  which: always,
  whoami: always,
  date: always,
  cal: always,
  echo: always,
  printf: always,
  uname: always,
  sw_vers: always,
  top: ([first = '']) => first === '-l',
  uptime: always,
  mdfind: always,
  mdls: always,
  git: readsGit,
  sort: without(/^-[^-]*o|^--(o|co)/),
  uniq: given => given.filter(word => !isFlag(word)).length < 2,
  cut: always,
  tr: always,
  jq: without(/\benv\b|\$ENV/),
  basename: always,
  dirname: always,
  realpath: always,
  readlink: always,
  tree: without(/^-\w*o|^--o/),
  open: ([first = '', ...given]) => first === '-R' && !given.some(isFlag),
  defaults: ([action = '']) => action === 'read',
  system_profiler: always,
  networksetup: ([action = '']) => action.startsWith('-get'),
  pmset: ([action = '']) => action === '-g',
  ioreg: always,
  sysctl: without(/^-\w*[wf]|=/),
};

export const onlyReads = ([program = '', ...given]: string[]) =>
  Object.hasOwn(READS, program) && READS[program]!(given);

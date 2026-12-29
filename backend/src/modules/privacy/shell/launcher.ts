import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';

const FILTER = path.join(import.meta.dirname, 'hideOutput.ts');
const EXECUTABLE = 0o700;
const SECONDS_TO_FINISH = 20;

const quoted = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

const script = () => `#!/bin/bash
run=/bin/bash
case "$SHELL" in */zsh | */bash) run=$SHELL ;; esac
case "$1" in
  *shell-snapshots* | *"pwd -P >"*) ;;
  *) exec "$run" -c "$1" ;;
esac
told=$(mktemp -u "\${TMPDIR:-/tmp}/brok-told.XXXXXX")
mkfifo -m 600 "$told" || exit 1
exec 4<>"$told"
rm -f "$told"
end="brok-end-$$-$RANDOM$RANDOM$RANDOM"
exec 3> >(BROK_COMMAND="$1" ELECTRON_RUN_AS_NODE=1 exec ${quoted(process.execPath)} --no-warnings ${quoted(FILTER)} "$end" 3>&-)
"$run" -c "$1" 1>&3 2>&1 3>&- 4>&-
code=$?
printf '%s' "$end" >&3
exec 3>&-
read -r -t ${SECONDS_TO_FINISH} -n 1 <&4
exit $code
`;

export function shellThatHides() {
  const file = path.join(Platform.DATA, 'bin', 'brok-shell');
  const body = script();
  if (Platform.isFile(file) && fs.readFileSync(file, 'utf8') === body) return file;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const fresh = `${file}.${process.pid}`;
  fs.writeFileSync(fresh, body, { mode: EXECUTABLE });
  fs.renameSync(fresh, file);
  return file;
}

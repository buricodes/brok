# Contributing to Brok

Thank you for helping. Changes come in as pull requests, and the maintainer (@buricodes) reviews and merges them.

## The rules

* **Nobody pushes to `main`.** Work in your own fork, on a branch, and open a pull request.
* **Only the maintainer merges and releases.** Do not run `npm run release`, change the version in `package.json` or add version tags. Every copy of Brok updates itself from this repository, so this step stays with one person.
* **Ask first about big changes.** Open an issue before you build a new feature, add a dependency or change how something looks.
* **One change per pull request.** Small ones are reviewed faster.

## Run it from source

You need Node 22.18 or later. Install everything and build the window once, in the main folder:

```
npm install
npm install --prefix backend
npm run build:window
```

These settings keep your test copy away from a Brok you already use:

```
cd backend
BROK_DATA=/tmp/brok-dev BROK_KEYS_FILE=/tmp/brok-dev/keys.json BROK_PORT=8895 BROK_HOOK_PORT=8896 npm start
```

Then open `http://127.0.0.1:8895/brok/app`. This runs the Bots and the window. The notch, dictation and Mac control need the packaged Mac app, whose native helpers are built by the maintainer. If you change those, say in the pull request what you could not test.

## Work on the window

Brok is written in TypeScript, and everything you see is drawn with React and Tailwind. All code follows [CODING_GUIDELINES.md](CODING_GUIDELINES.md). To see your changes as you save them, start a test copy of Brok as above, then run this in the main folder:

```
BROK_PRACTICE_URL=http://127.0.0.1:8895 npm run dev:window
```

and open `http://127.0.0.1:9985/brok/app`.

Colours, sizes and corners are named in `frontend/src/app/theme.css`. Only those names work, and one step of spacing is one pixel.

## Where things live

* `backend/server.mjs` starts everything. The backend itself is TypeScript in `backend/src/`, which Node runs as it is:
  * `modules/` has one folder per feature, such as `email/`, `routines/` or `voice/`. `modules/engine/` decides which Bot works when and runs the jobs, `modules/tools/` lists the tools they can use.
  * `app/` takes the requests in and passes them to the modules: `start.ts` starts it all, `requests.ts` decides who answers, `routes.ts` holds the addresses under `/brok/`, `window/` and `calls/` what the window asks, and `connect.ts` is where modules get to know each other.
  * `lib/` holds what every module may use, such as the database (`store.ts`), and knows nothing about the modules. `config/` holds the settings, `types/` the shapes of the stored data.
* `npm run typecheck` checks the types of the window, the backend and the Mac app.
* `frontend/src/` is the window: `app/` starts it and decides what is open, `features/` has one folder per part of the window, `components/` and `lib/` hold what they share, and `pageFrame/` runs inside the pages Bots make. `npm run build:window` puts the result in `backend/public/web/`, which is not in git.
* `shared/` holds what the window, the Mac app and the backend all need. `backend/shared` is a link to it. Node runs these files as they are, so use only TypeScript that can be left out: no enums and no namespaces.
* `mascot/src/` is the Mac app: `main/` has one folder per feature, such as `hands/`, which uses the Mac for the user. `windows/` holds what it draws, in React: the notch, the drawings on the screen, the typed bar and the right click menu. `preload/` connects the two. `desktop/src/` is the Linux app. `npm run build:mac-app` builds both into their `dist/` folders, start pages included.
* `backend/src/modules/x/` (posts for X) shows how code should look: a folder per feature, one job per file, small functions, whole words as names.

## Tests

Run `npm install` once in the main folder and once in `backend`. Then:

* `npm test` builds the window and the Mac app and runs every test: `test:parts` (the parts of the window and the notch), `test:brok` (everything else) and `test:journeys` (whole journeys in Chrome). They use temporary data and stand in websites, so they never touch your own Brok or a real account. Some open Chrome and are skipped without it.
* `npm run lint` finds names that do not exist and code that nothing uses.
* `npm run typecheck` checks the TypeScript.
* `npm run format` lays the code out the same way everywhere.

New features need tests, and so does every fixed bug where that is possible.

## Before you open a pull request

* Try the change yourself and say what you tested, and on which system. Add a screenshot if it changes something people see.
* Run `npm run lint`, `npm run typecheck` and `npm test`. GitHub runs them on your pull request too.
* Match the code around yours: clear names, small functions and no comments unless something is truly hard to follow.
* Write text people see in plain UK English, without long dashes.
* Never include keys, passwords, personal details or your own Brok data.

## Take extra care with

Changes to `install.sh`, `backend/src/modules/updates/updates.ts`, `backend/src/app/guard.ts`, `backend/src/modules/approvals/approvals.ts`, `backend/src/modules/mac/guard.ts`, `backend/src/lib/keystore.ts`, `tools/` or any dependency are reviewed line by line, because they protect everyone who runs Brok. Explain why the change is needed.

## Security problems

Do not open a public issue. Use **Report a vulnerability** on the Security tab of the repository.

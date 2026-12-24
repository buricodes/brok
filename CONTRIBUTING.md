# Contributing to Brok

Thank you for helping. Changes come in as pull requests, and the maintainer (@buricodes) reviews and merges them.

## The rules

* **Nobody pushes to `main`.** Work in your own fork, on a branch, and open a pull request.
* **Only the maintainer merges and releases.** Do not run `npm run release`, change the version in `package.json` or add version tags. Every copy of Brok updates itself from this repository, so this step stays with one person.
* **Ask first about big changes.** Open an issue before you build a new feature, add a dependency or change how something looks.
* **One change per pull request.** Small ones are reviewed faster.

## Run it from source

You need Node 22 or later. These settings keep your test copy away from a Brok you already use:

```
cd backend
npm install
BROK_DATA=/tmp/brok-dev BROK_KEYS_FILE=/tmp/brok-dev/keys.json BROK_PORT=8895 BROK_HOOK_PORT=8896 npm start
```

Then open `http://127.0.0.1:8895/brok/app`. This runs the Bots and the window. The notch, dictation and Mac control need the packaged Mac app, whose native helpers are built by the maintainer. If you change those, say in the pull request what you could not test.

## Where things live

* `backend/server.mjs` starts everything. `backend/routes/` answers the addresses under `/brok/`, one file per subject. `backend/webapp.mjs` holds the actions the window can call.
* `backend/engine.mjs` decides which Bot works when, `backend/engine/` runs the jobs, and `backend/mcp.mjs` lists the tools they can use.
* `backend/app.html` is the window and `backend/window/` holds its main scripts: `chat.js` draws a chat, `sidebar.js` the list on the left, `actions.js` and `buttons.js` say what each click does. Bigger parts have their own script and stylesheet, such as `tasks.js` and `tasks.css`. There is no build step: the scripts load in the order `app.html` lists them and share their top level names.
* `mascot/` is the Mac app and `mascot/notch/` holds the scripts of the notch, `mascot/hands/` uses the Mac for the user and `mascot/pages/` reads websites. `desktop/` is the Linux app.
* `backend/x/` (posts for X) and `backend/routes/` show how new code should look: a folder per feature, one job per file, small functions, whole words as names. Some older files still have long functions. Splitting one up is welcome, in its own commit.

## Tests

Run `npm install` once in the main folder and once in `backend`. Then:

* `npm test` runs every test. They use temporary data and stand in websites, so they never touch your own Brok or a real account. Some open Chrome and are skipped without it.
* `npm run lint` finds names that do not exist and code that nothing uses.
* `npm run format` lays the code out the same way everywhere.

New features need tests, and so does every fixed bug where that is possible.

## Before you open a pull request

* Try the change yourself and say what you tested, and on which system. Add a screenshot if it changes something people see.
* Run `node --check` on every JavaScript file you changed.
* Match the code around yours: clear names, small functions and no comments unless something is truly hard to follow.
* Write text people see in plain UK English, without long dashes.
* Never include keys, passwords, personal details or your own Brok data.

## Take extra care with

Changes to `install.sh`, `backend/updates.mjs`, `backend/guard.mjs`, `backend/approvals.mjs`, `backend/macguard.mjs`, `backend/keystore.mjs`, `tools/` or any dependency are reviewed line by line, because they protect everyone who runs Brok. Explain why the change is needed.

## Security problems

Do not open a public issue. Use **Report a vulnerability** on the Security tab of the repository.

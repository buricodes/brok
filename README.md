# Brok

A team of AI Bots that lives on your own computer. You talk to Brok, Brok hands work to the other Bots, and they report back. Runs on macOS (Apple silicon) and Linux.

## Install

Paste this into a terminal:

```
curl -fsSL https://raw.githubusercontent.com/buricodes/brok/main/install.sh | bash
```

It downloads the latest release, offers to install Claude Code (your Bots think with your own Claude subscription, or any API key), and opens Brok. Setup walks you through the rest.

**Mac:** Brok lives in the menu bar and the notch. Open the window with Control Command O. Click the notch to talk, hold Option to dictate anywhere.

**Linux:** Brok goes into your app menu and the tray, starts when you log in, and opens with Control Alt B. The notch, dictation, screen reading, iMessage and the Apple apps are Mac only; everything else is the same. Install `libsecret-tools` so keys go in the system keyring.

Docker is optional and gives each Bot its own computer with a browser.

## Updates

Brok checks for a new release every few hours. When one is out you get a message in the inbox, a notification, and an Update button in the sidebar. One click installs it and reopens Brok; your Bots, chats and settings stay as they are. You can also check in Settings, General.

## What it does

* Chats with each Bot, group rooms, tasks, routines (schedules, every morning, on new email, or from a web link), an inbox of what happened while you were away.
* A Brain map of everything your Bots know.
* Voice in and out, meeting notes, image and video generation with your own keys.
* Plugins (MCP servers), a Bot API on your computer, a `brok` terminal command, team import and export.
* Spending limits, pause controls, approvals before risky actions, encrypted daily backups.

## Brain

Each Bot thinks with Claude Code (your subscription) or any API key and model: Anthropic, OpenAI, OpenRouter, Gemini, Groq, DeepSeek, Mistral, xAI, local Ollama, or any OpenAI compatible endpoint.

## Making a release

On the Mac that builds Brok:

```
npm install
npm run release -- minor "What changed in this version"
```

This bumps the version (`patch`, `minor`, `major` or an exact number like `1.2.0`), builds the Mac and Linux downloads, tags the commit, pushes, and publishes a GitHub release. Everyone running Brok sees the update within a few hours. `npm run dist` only builds the downloads.

## Layout

* `backend/` the local server: Bots, transcripts, routines, approvals, voice, tools for the Bots, the Brok window (`app.html`, `app.js`).
* `mascot/` the Mac app: notch, dictation, and the window host.
* `desktop/` the Linux app.
* `tools/` packaging and release.

Data lives in `~/Library/Application Support/Brok` on a Mac and `~/.local/share/brok` on Linux.

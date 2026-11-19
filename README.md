# Brok

A local, multi-agent desktop assistant for macOS. It runs a small backend on your Mac and drives a native desktop surface, with voice, scheduled routines, and an optional per-agent Linux sandbox.

## Parts

- `backend/` — local server: agent runtime, transcripts, routines, approvals, voice (ElevenLabs / on-device Whisper), per-agent sandboxes (Docker), tools served to the agent over MCP.
- `mascot/` — the desktop surface: a notch panel (Electron) with push-to-talk, dictation, and a native key/paste helper (Swift).
- `tools/` — packaging helpers.
- `*.sh` — dev/run scripts.

## Brain

Each agent's brain is pluggable: a local coding CLI, or any API key + model (OpenAI, Anthropic, OpenRouter, Gemini, Groq, DeepSeek, Mistral, local Ollama, or any OpenAI-compatible endpoint).

## Agent computers

With Docker Desktop running, each agent can get its own Linux desktop + Chromium and drive it with browser tools. Without Docker, agents work on the host directly.

## Voice

An ElevenLabs key enables dictation (Scribe) and read-aloud. Dictation falls back to on-device Whisper when available.

## Where data lives

Agent data, logs, and config live under the user's Application Support and Logs folders, and in `backend/gates.json`. Personal use.

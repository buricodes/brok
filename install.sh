#!/bin/bash
set -e
REPO="${BROK_REPO:-buricodes/brok}"
OS="$(uname -s)"
ARCH="$(uname -m)"
say() { printf '\n\033[1m%s\033[0m\n' "$1"; }
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

PUBLIC_KEY='-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEQiROVnTpOBUBw/y6hfZWsXWUF+CI
uR2GltCKnAahMYERjH1ARBPccvAWyVfhoCjTEcLEnpSsfPWBKzsggxYPHA==
-----END PUBLIC KEY-----'

download() {
  local URL="$1" FILE="$2"
  curl -fL --progress-bar "$URL" -o "$FILE"
  curl -fsSL "$URL.sig" -o "$FILE.sig" || { echo "This download has no signature, so it was not installed."; exit 1; }
  printf '%s\n' "$PUBLIC_KEY" > "$TMP/brok.pem"
  local OPENSSL=openssl; [[ -x /usr/bin/openssl ]] && OPENSSL=/usr/bin/openssl
  if ! command -v "$OPENSSL" >/dev/null 2>&1; then echo "Install openssl first, so Brok can check the download."; exit 1; fi
  if ! "$OPENSSL" dgst -sha256 -verify "$TMP/brok.pem" -signature "$FILE.sig" "$FILE" >/dev/null 2>&1; then
    echo "This download was not signed by Brok, so it was not installed."; exit 1
  fi
}

check_version() {
  [[ -z "$BROK_VERSION" ]] && return 0
  grep -Eq "\"version\": *\"${BROK_VERSION//./\\.}\"" "$1/version.json" 2>/dev/null && return 0
  echo "This download is not version $BROK_VERSION, so it was not installed."; exit 1
}

claude_step() {
  [[ -n "$BROK_UPDATE" ]] && return 0
  if ! command -v claude >/dev/null 2>&1 && [[ ! -x "$HOME/.local/bin/claude" ]]; then
    say "Claude Code"
    echo "Your Bots think with Claude. The easiest way is Claude Code with your Claude subscription."
    if [[ -r /dev/tty ]]; then
      read -r -p "Install Claude Code now? [Y/n] " yn < /dev/tty || yn=y
    else yn=n; fi
    if [[ ! "$yn" =~ ^[Nn] ]]; then curl -fsSL https://claude.ai/install.sh | bash; else echo "Skipped. You can paste an API key in Brok's setup instead."; fi
  fi
}

brok_app_runs() { pgrep -f "^$1/Brok.app/Contents/MacOS/Brok( --.*)?$" >/dev/null 2>&1; }

close_brok() {
  pkill -x Brok 2>/dev/null || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do sleep 1; brok_app_runs "$1" || return 0; done
  pkill -9 -f "^$1/Brok.app/Contents/MacOS/Brok( --.*)?$" 2>/dev/null || true
  sleep 1
}

open_brok() {
  for _ in 1 2 3 4 5; do
    open "$1/Brok.app" 2>/dev/null || true
    sleep 2
    brok_app_runs "$1" && return 0
  done
  echo "Brok did not open by itself. Open it from your Applications folder."
}

install_mac() {
  local URL="${BROK_ZIP_URL:-https://github.com/$REPO/releases/latest/download/Brok-mac.zip}"
  local DEST="${BROK_DEST:-$HOME/Applications}"
  if [[ "$ARCH" != arm64 ]]; then echo "Brok needs a Mac with Apple silicon (M1 or newer)."; exit 1; fi
  say "Downloading Brok"
  download "$URL" "$TMP/Brok.zip"
  /usr/bin/ditto -x -k "$TMP/Brok.zip" "$TMP"
  check_version "$TMP/Brok.app/Contents/Resources/backend"
  say "Installing Brok into $DEST"
  mkdir -p "$DEST"
  if [[ "$DEST" == "$HOME/Applications" || -n "$BROK_UPDATE" ]]; then close_brok "$DEST"; fi
  rm -rf "$DEST/Brok.app"
  mv "$TMP/Brok.app" "$DEST/Brok.app"
  xattr -dr com.apple.quarantine "$DEST/Brok.app" 2>/dev/null || true
  if [[ -n "$BROK_UPDATE" ]]; then
    launchctl kickstart -k "gui/$(id -u)/local.brok.backend" >/dev/null 2>&1 || true
    sleep 2; open_brok "$DEST"; echo "Brok is up to date."; exit 0
  fi
  claude_step
  if ! command -v docker >/dev/null 2>&1 && [[ ! -d /Applications/Docker.app ]]; then
    echo; echo "Optional: install Docker Desktop (docker.com) later to give each Bot its own computer."
  fi
  [[ -n "$BROK_NO_OPEN" ]] && exit 0
  say "Opening Brok"
  open "$DEST/Brok.app"
  echo "Brok lives in your menu bar and the notch. Open the Brok window any time with Control Command O, or by clicking Brok in your Applications folder."
}

install_linux() {
  case "$ARCH" in x86_64|amd64) A=x64 ;; aarch64|arm64) A=arm64 ;; *) echo "Brok for Linux needs a 64 bit Intel, AMD or ARM computer."; exit 1 ;; esac
  local URL="${BROK_ZIP_URL:-https://github.com/$REPO/releases/latest/download/Brok-linux-$A.tar.gz}"
  local DEST="${BROK_DEST:-${XDG_DATA_HOME:-$HOME/.local/share}/brok-app}"
  local BIN="$HOME/.local/bin" APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications" ICONS="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/512x512/apps"
  say "Downloading Brok"
  download "$URL" "$TMP/brok.tar.gz"
  tar -xzf "$TMP/brok.tar.gz" -C "$TMP"
  check_version "$(echo "$TMP"/Brok-linux-*/resources/backend)"
  say "Installing Brok into $DEST"
  pkill -f "$DEST/brok" 2>/dev/null || true; sleep 1
  rm -rf "$DEST"; mkdir -p "$(dirname "$DEST")"
  mv "$TMP"/Brok-linux-*/ "$DEST"
  mkdir -p "$BIN" "$APPS" "$ICONS"
  ln -sf "$DEST/brok-app" "$BIN/brok-app"
  cp "$DEST/brok.png" "$ICONS/brok.png"
  cat > "$APPS/brok.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Brok
Comment=Your team of AI Bots
Exec="$BIN/brok-app" %U
Icon=brok
Terminal=false
Categories=Utility;Office;
StartupWMClass=Brok
EOF
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1 || true
  if [[ -n "$BROK_UPDATE" ]]; then (nohup "$BIN/brok-app" >/dev/null 2>&1 &); echo "Brok is up to date."; exit 0; fi
  claude_step
  if ! command -v docker >/dev/null 2>&1; then
    echo; echo "Optional: install Docker (docs.docker.com/engine/install) later to give each Bot its own computer."
  fi
  if ! command -v secret-tool >/dev/null 2>&1; then
    echo "Tip: install libsecret-tools (secret-tool) so Brok keeps your keys in the system keyring."
  fi
  [[ -n "$BROK_NO_OPEN" ]] && exit 0
  say "Opening Brok"
  (nohup "$BIN/brok-app" >/dev/null 2>&1 &)
  echo "Brok is in your app menu and the tray. Open the window any time with Control Alt B."
}

case "$OS" in
  Darwin) install_mac ;;
  Linux) install_linux ;;
  *) echo "Brok runs on macOS and Linux."; exit 1 ;;
esac

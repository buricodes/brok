#!/bin/bash
# Display :1 -> VNC :5900 -> noVNC :6080 ; Chromium CDP :9222 (loopback) -> gate.py :9223 (needs BOX_KEY)
export DISPLAY=:1
Xvfb :1 -screen 0 ${BOX_W:-1280}x${BOX_H:-800}x24 -nolisten tcp &
sleep 1
fluxbox >/dev/null 2>&1 &
x11vnc -display :1 -forever -shared -passwd "${SCREEN_KEY:?}" -quiet -rfbport 5900 >/dev/null 2>&1 &
websockify --web /usr/share/novnc 6080 localhost:5900 >/dev/null 2>&1 &
python3 -c "${BOX_GATE:?}" >/dev/null 2>&1 &
while true; do
  chromium --no-sandbox --no-first-run --no-default-browser-check --hide-crash-restore-bubble --disable-dev-shm-usage --start-maximized \
    --disk-cache-size=104857600 --renderer-process-limit=4 --remote-debugging-port=9222 --user-data-dir=/home/box/.chrome --password-store=basic --window-position=0,0 \
    --window-size=${BOX_W:-1280},${BOX_H:-800} about:blank >/dev/null 2>&1
  sleep 1
done

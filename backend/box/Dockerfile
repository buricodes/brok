# Brok Bot computer: a small Linux desktop with Chromium, viewable over noVNC and drivable over CDP.
FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive LANG=C.UTF-8
RUN apt-get update && apt-get install -y --no-install-recommends \
      xvfb x11vnc fluxbox novnc websockify chromium socat xdotool dbus-x11 \
      fonts-noto-core fonts-noto-color-emoji ca-certificates curl python3 tini \
    && rm -rf /var/lib/apt/lists/* \
    && useradd -m -s /bin/bash box
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
LABEL brok.film=1
RUN apt-get update && apt-get install -y --no-install-recommends pulseaudio pulseaudio-utils && rm -rf /var/lib/apt/lists/*
LABEL brok.hear=1
COPY start.sh /usr/local/bin/start.sh
RUN chmod +x /usr/local/bin/start.sh
USER box
WORKDIR /home/box
EXPOSE 6080 9223
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/start.sh"]

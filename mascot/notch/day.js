async function dayAct(a, d) {
  const send = (u, b) =>
    fetch(`${BASE}${u}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(b || {}),
    })
      .then(r => r.json())
      .catch(() => ({}));
  if (a === 'day-report' || a === 'day-report-week') {
    if (D.day && D.day.summaryReady) {
      dayEndClosed = D.day.date;
      send('/brok/day/seen', {});
    }
    weekOpen = false;
    return openApp({ page: 'day', view: a === 'day-report-week' ? 'week' : undefined });
  }
  if (a === 'day-week') {
    WK = await send('/brok/day/week', {});
    weekOpen = true;
    return render();
  }
  if (a === 'day-back') {
    weekOpen = false;
    return render();
  }
  if (a === 'day-close') {
    dayEndClosed = D.day.date;
    send('/brok/day/seen', {});
    return render();
  }
  if (a === 'day-talk') {
    dayEndClosed = D.day.date;
    send('/brok/day/seen', {});
    hovering = false;
    render();
    return sendTyped("Let's talk about my day. Use my_day.");
  }
  if (a === 'day-pause' || a === 'day-resume') {
    await send('/brok/day/pause', { paused: a === 'day-pause' ? 'hour' : null });
    flash = { text: a === 'day-pause' ? 'Paused for an hour' : 'Tracking again', until: Date.now() + 2500 };
    return refreshPending();
  }
  if (a === 'day-nudge' && nudgeShow) {
    send('/brok/day/nudge', { id: nudgeShow.n.id, action: d.do });
    if (d.do === 'focus') {
      nudgeShow = null;
      sendTyped(
        'I keep switching between things. Help me pick one thing to focus on for the next 25 minutes.',
      );
      return render();
    }
    flash = {
      text: d.do === 'quiet_today' ? 'Leaving you to it' : d.do === 'snooze' ? 'Checking in later' : 'Nice',
      until: Date.now() + 2500,
    };
    nudgeShow = null;
    return render();
  }
}
function dayTick() {
  const day = D.day;
  if (!day) return;
  const n = day.nudge;
  if (n && !nudgeSeen.has(n.id)) {
    nudgeSeen.add(n.id);
    nudgeShow = { n, until: Date.now() + 9000 };
    cue('needs');
  }
  if (day.summaryReady && daySumFor !== day.date) {
    daySumFor = day.date;
    fetch(`${BASE}/brok/day/summary`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    })
      .then(r => r.json())
      .then(s => {
        daySum = s;
        render();
      })
      .catch(() => {
        daySumFor = '';
      });
  }
}

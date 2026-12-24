const EVERY_MS = 90;
const LINGER_MS = 700;
const OPENS = { across: 260, down: 90 };
const STAYS = { across: 380, down: 230 };

module.exports = function createDragWatch({ kit, screen, display, enabled, blocked, started, near, away }) {
  const state = { known: null, dragging: false, near: false, wasDown: false, leaving: null };

  function isOver({ across, down }) {
    const { x, y } = screen.getCursorScreenPoint();
    const { bounds } = display();
    const middle = bounds.x + bounds.width / 2;
    return Math.abs(x - middle) <= across && y >= bounds.y - 1 && y <= bounds.y + down;
  }
  function leave() {
    clearTimeout(state.leaving);
    state.leaving = null;
    if (!state.near) return;
    state.near = false;
    away();
  }
  function released({ count }) {
    state.known = count;
    state.wasDown = false;
    if (!state.dragging) return;
    state.dragging = false;
    if (state.near) state.leaving = setTimeout(leave, LINGER_MS);
  }
  function check() {
    if (!enabled()) return leave();
    if (state.known === null) state.known = kit('dragState', { count: true }).count;
    const now = kit('dragState');
    if (!now.down) return state.wasDown ? released(kit('dragState', { count: true })) : undefined;
    state.wasDown = true;
    if (!state.dragging) {
      if (now.count === state.known || !now.useful || blocked()) return;
      state.dragging = true;
      started(screen.getCursorScreenPoint());
    }
    const over = isOver(state.near ? STAYS : OPENS);
    if (over && !state.near) {
      state.near = true;
      near();
    } else if (!over) leave();
  }

  const timer = setInterval(() => {
    try {
      check();
    } catch {}
  }, EVERY_MS);
  return { dropped: leave, stop: () => clearInterval(timer) };
};

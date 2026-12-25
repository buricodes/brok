let redraw = () => {};

export const trayChanged = () => redraw();
export function onTrayChange(run: () => void) {
  redraw = run;
}

const CONTROL = 1;
const COMMAND_OR_OPTION = 6;
const TAP_MS = 600;

export function createControlTap() {
  let since = 0;
  return function isTap(keys: number, now: number) {
    const isAlone = !(keys & COMMAND_OR_OPTION);
    if (keys & CONTROL && isAlone) {
      since ||= now;
      return false;
    }
    const wasTap = since > 0 && now - since < TAP_MS && isAlone;
    since = 0;
    return wasTap;
  };
}

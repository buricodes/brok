import { isLight, lookSchema, START_LOOK, styleOf, type Look } from '@/features/look/index.ts';
import { Store } from '@/lib/Store.ts';

const PLACE = 'brok.look';
const CHANGING_MS = 320;
const PAINTED = /^--(color|shadow|drop-shadow|text-shadow|background-image)-/;

function keptLook() {
  try {
    return lookSchema.parse(JSON.parse(localStorage.getItem(PLACE) ?? '{}'));
  } catch {
    return START_LOOK;
  }
}

function rulesIn(rules: CSSRuleList): CSSStyleRule[] {
  return [...rules].flatMap(rule => {
    if (rule instanceof CSSStyleRule) return rule.selectorText.includes(':root') ? [rule] : [];
    return rule instanceof CSSGroupingRule ? rulesIn(rule.cssRules) : [];
  });
}

function valuesInUse() {
  const styles = [...document.styleSheets]
    .flatMap(sheet => rulesIn(sheet.cssRules))
    .map(({ style }) => style);
  return Object.fromEntries(
    styles.flatMap(style =>
      [...style].filter(name => PAINTED.test(name)).map(name => [name, style.getPropertyValue(name).trim()]),
    ),
  );
}

class LookStore extends Store<Look> {
  #sheet?: CSSStyleSheet;
  #values: Record<string, string> = {};
  #changing = 0;

  constructor() {
    super(keptLook());
  }

  start() {
    this.#values = valuesInUse();
    this.#sheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, this.#sheet];
    this.#paint();
  }

  change = (part: Partial<Look>) => {
    this.set({ ...this.state, ...part });
    localStorage.setItem(PLACE, JSON.stringify(this.state));
    this.#showChange();
    this.#paint();
  };

  startOver = () => this.change(START_LOOK);

  #paint() {
    document.documentElement.toggleAttribute('data-paper', isLight(this.state.theme));
    this.#sheet?.replaceSync(styleOf(this.state, this.#values));
  }

  #showChange() {
    const { classList } = document.documentElement;
    classList.add('look-changing');
    clearTimeout(this.#changing);
    this.#changing = window.setTimeout(() => classList.remove('look-changing'), CHANGING_MS);
  }
}

export const lookStore = new LookStore();

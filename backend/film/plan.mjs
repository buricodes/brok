import { oneLine } from './words.mjs';

const MOST_STEPS = 8;
const MOST_ACTIONS = 12;
const LONGEST_TEXT = 300;
const LONGEST_WAIT = 5;
const KINDS = ['click', 'type', 'press', 'choose', 'hover', 'scroll', 'wait', 'see'];
const KEYS = ['Enter', 'Tab', 'Escape', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Space'];

const example = '{"click":"Order"}, {"type":"Ada","into":"Your name"} or {"see":"Order received"}';

function readAction(raw, where) {
  const kind = KINDS.find(each => raw?.[each] !== undefined);
  if (!kind) throw new Error(`${where} has an action Brok does not know. Use for example ${example}.`);
  if (kind === 'wait') return { kind, seconds: Math.min(LONGEST_WAIT, Math.max(0, Number(raw.wait) || 0)) };

  const value = String(raw[kind]).slice(0, LONGEST_TEXT);
  if (!value.trim()) throw new Error(`${where} has an empty ${kind}.`);
  if (kind === 'type') {
    if (!raw.into) throw new Error(`${where} types something but does not say into which field.`);
    return { kind, text: value, target: String(raw.into) };
  }
  if (kind === 'choose') {
    if (!raw.in) throw new Error(`${where} chooses something but does not say in which list.`);
    return { kind, text: value, target: String(raw.in) };
  }
  if (kind === 'press') {
    if (!KEYS.includes(value)) throw new Error(`${where} can only press ${KEYS.join(', ')}.`);
    return { kind, key: value };
  }
  return { kind, target: value };
}

export function readPlan({ title, steps }) {
  const list = Array.isArray(steps) ? steps : [];
  if (!list.length || list.length > MOST_STEPS)
    throw new Error(`Give between 1 and ${MOST_STEPS} steps, each with a title and what to do.`);
  const parts = list.map((step, index) => {
    const where = `Step ${index + 1}`;
    const name = oneLine(step?.title, 40);
    if (!name) throw new Error(`${where} needs a short title.`);
    const actions = [].concat(step.do || []).slice(0, MOST_ACTIONS);
    if (!actions.length) throw new Error(`${where} has nothing to do.`);
    return { title: name, actions: actions.map(action => readAction(action, where)) };
  });
  if (!parts.at(-1).actions.some(action => action.kind === 'see'))
    throw new Error(
      'The last step must check the result with see, for example {"see":"Order received"}. Without it the film cannot show that it works.',
    );
  return { title: oneLine(title, 70) || 'What I made', parts };
}

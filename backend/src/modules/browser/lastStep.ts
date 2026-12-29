import type { McpAnswer } from '../../lib/mcpServer.ts';
import * as Approvals from '../approvals/index.ts';
import type { Driver, Given } from './types.ts';

interface Spot {
  address: string;
  label: string;
  role: string;
  isField: boolean;
  button: string;
}
interface Place {
  agentId: string;
  driver: Driver;
  typed: boolean;
}

const DESCRIBE = `const describe = start => {
  const field = 'textarea,select,[contenteditable=""],[contenteditable=true],[role=textbox],[role=combobox],[role=searchbox],input:not([type=button]):not([type=submit]):not([type=image]):not([type=reset]):not([type=checkbox]):not([type=radio])';
  const presses = 'button,a,summary,input,[role=button],[role=link],[role=menuitem],[role=option],[role=tab],[role=switch]';
  const text = node => {
    if (!node) return '';
    const by = (node.getAttribute('aria-labelledby') || '').split(' ').map(id => id && document.getElementById(id)?.textContent).filter(Boolean).join(' ');
    const picture = node.querySelector?.('img[alt],svg title');
    const all = [by, node.getAttribute('aria-label'), node.innerText, node.type === 'password' ? '' : node.matches('input') && !node.matches(field) ? node.value : '', node.title, picture?.getAttribute('alt') || picture?.textContent];
    return (all.find(each => each && each.trim()) || '').trim().slice(0, 300);
  };
  const named = node => [node.getAttribute('aria-label'), node.getAttribute('placeholder'), node.getAttribute('aria-placeholder'), node.labels?.[0]?.innerText, node.name].filter(Boolean).join(' ').slice(0, 300);
  const box = start.closest?.(field);
  const own = box || start.closest?.('label')?.control || start.closest?.(presses) || start;
  const isField = !!own.matches?.(field);
  const isLink = !!own.matches?.('a,[role=link]');
  const button = own.form ? own.form.querySelector('button:not([type=button]):not([type=reset]),input[type=submit],input[type=image]') : null;
  return JSON.stringify({ address: location.href, label: isField ? named(own) : text(own), role: isField ? 'TextField' : isLink ? 'Link' : 'Button', isField, button: text(button) });
};`;
const ELEMENT = `element => { ${DESCRIBE} return describe(element); }`;
const ACTIVE = `() => { ${DESCRIBE} let at = document.activeElement || document.body; while (at.shadowRoot?.activeElement) at = at.shadowRoot.activeElement; return describe(at); }`;
const atPoint = (x: number, y: number) =>
  `() => { ${DESCRIBE} let at = document.elementFromPoint(${x}, ${y}) || document.body; while (at.shadowRoot?.elementFromPoint(${x}, ${y})) { const deeper = at.shadowRoot.elementFromPoint(${x}, ${y}); if (deeper === at) break; at = deeper; } return describe(at); }`;
const RESULT = /### Result\n(".*")/;
const PRESSES_KEY = /^(browser_press_key|browser_press_sequentially)$/;
const WRITES = /^browser_(type|fill_form|file_upload)$/;
const SENDS_KEY = /^((control|meta|controlormeta|shift)\+)*(enter|return|numpadenter)$/i;
const DENIED =
  'The user said no to this. Do not try another way. Carry on without it, or ask them what they would like instead.';
const CHANGED =
  'The button changed while the user was asked, so nothing was pressed. Look at the page again.';

const howToFind = (tool: string, input: Given): Given | null => {
  const target = input.target ?? input.ref;
  if (tool === 'browser_click' && target) return { target, element: 'the button', function: ELEMENT };
  if (tool === 'browser_type' && target) {
    const sends = input.submit || (input.slowly && /\n/.test(String(input.text)));
    return sends ? { target, element: 'the field', function: ELEMENT } : null;
  }
  if (tool === 'browser_mouse_click_xy')
    return { function: atPoint(Number(input.x) || 0, Number(input.y) || 0) };
  if (PRESSES_KEY.test(tool) && /enter|return|^space$|^ $/i.test(String(input.key ?? input.text ?? '')))
    return { function: ACTIVE };
  return null;
};

function lastButton(tool: string, input: Given, spot: Spot, typed: boolean) {
  const isLast = (label: string, role: string) => !!label && Approvals.isLastStep(label, role, typed);
  if (!spot.isField) return isLast(spot.label, spot.role) ? spot.label : '';
  if (/click/.test(tool)) return '';
  const keys = String(input.key ?? 'Enter');
  if (!SENDS_KEY.test(keys)) return '';
  if (/^(control|meta)/i.test(keys)) return spot.button || 'Send';
  if (Approvals.isMessageBox(spot.label) && !/shift/i.test(keys)) return spot.button || 'Send';
  return isLast(spot.button, 'Button') ? spot.button : '';
}

async function lookAt(driver: Driver, how: Given): Promise<Spot | McpAnswer> {
  const answer = await driver.call('browser_evaluate', how);
  const text = answer.content.map(each => each.text ?? '').join('\n');
  const found = RESULT.exec(text)?.[1];
  if (answer.isError || !found) return { ...answer, isError: true };
  return JSON.parse(JSON.parse(found)) as Spot;
}
const isAnswer = (found: Spot | McpAnswer): found is McpAnswer => 'content' in found;

async function addressNow(driver: Driver) {
  const spot = await lookAt(driver, { function: ACTIVE });
  return isAnswer(spot) ? '' : spot.address;
}

const mayWrite = async (agentId: string, driver: Driver, tool: string, input: Given) =>
  !Approvals.isNearPrivate(agentId) || Approvals.mayWriteOn(agentId, await addressNow(driver), tool, input);

export async function beforeStep({ agentId, driver, typed }: Place, tool: string, input: Given) {
  if (WRITES.test(tool) && !(await mayWrite(agentId, driver, tool, input))) throw new Error(DENIED);
  const how = howToFind(tool, input);
  if (!how) return null;
  const spot = await lookAt(driver, how);
  if (isAnswer(spot)) return spot;
  const label = lastButton(tool, input, spot, typed);
  if (!label || Approvals.pressesFreely(spot.address)) return null;
  if (!(await Approvals.mayPress(agentId, spot.address, label))) throw new Error(DENIED);
  const again = await lookAt(driver, how);
  if (isAnswer(again)) return again;
  if (again.address !== spot.address || lastButton(tool, input, again, typed) !== label)
    throw new Error(CHANGED);
  return null;
}

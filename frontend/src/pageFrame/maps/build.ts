const SVG = 'http://www.w3.org/2000/svg';

type Props = Record<string, string>;

function fill<Made extends Element>(element: Made, props: Props, children: (Node | string)[]) {
  for (const [name, value] of Object.entries(props)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

export const make = <Name extends keyof HTMLElementTagNameMap>(
  name: Name,
  props: Props = {},
  ...children: (Node | string)[]
) => fill(document.createElement(name), props, children);

export const draw = <Name extends keyof SVGElementTagNameMap>(
  name: Name,
  props: Props = {},
  ...children: Node[]
) => fill(document.createElementNS(SVG, name), props, children);

const SAFE_PARTS = new Set(
  (
    'svg g path rect circle ellipse line polyline polygon text tspan textpath defs marker symbol style title desc ' +
    'switch a lineargradient radialgradient stop clippath mask pattern filter fedropshadow fegaussianblur feoffset ' +
    'feblend femerge femergenode feflood fecomposite fecolormatrix'
  ).split(' '),
);
const VIEWER_MARK = 'data-look';
const OWN_MARK = 'data-drawn-as';
const FROM_OUTSIDE = /@import[^;]*;?|(?:url|src|image-set)\((?!\s*["']?#)[^)]*\)?/gi;

function withoutAddresses(styles: string) {
  let cleaned = styles.replaceAll('\\', '');
  for (let before = ''; before !== cleaned;) {
    before = cleaned;
    cleaned = cleaned.replace(FROM_OUTSIDE, '');
  }
  return cleaned;
}

function isSafeAttribute({ name, value }: Attr) {
  if (/^(on|data-)/i.test(name)) return false;
  if (/href$/i.test(name)) return value.startsWith('#');
  return !value.includes('\\') && withoutAddresses(value) === value;
}

function cleanPart(part: Element) {
  if (!SAFE_PARTS.has(part.localName.toLowerCase())) return part.remove();
  const drawnAs = part.getAttribute(VIEWER_MARK);
  for (const attribute of [...part.attributes])
    if (!isSafeAttribute(attribute)) part.removeAttribute(attribute.name);
  if (drawnAs !== null) part.setAttribute(OWN_MARK, drawnAs);
  if (part.localName === 'style')
    part.textContent = withoutAddresses(part.textContent).replaceAll(`[${VIEWER_MARK}`, `[${OWN_MARK}`);
}

function fitToItsSize(drawing: SVGSVGElement) {
  const [, , width = 0, height = 0] = (drawing.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  if (!width) return;
  drawing.setAttribute('width', String(Math.ceil(width)));
  drawing.setAttribute('height', String(Math.ceil(height)));
  drawing.style.maxWidth = '100%';
  drawing.style.height = 'auto';
}

export function cleanDrawing(source: string): SVGSVGElement {
  const drawing = new DOMParser().parseFromString(source, 'text/html').querySelector('svg');
  if (!drawing) throw new Error('No drawing');
  for (const part of [drawing, ...drawing.querySelectorAll('*')]) cleanPart(part);
  fitToItsSize(drawing);
  return drawing;
}

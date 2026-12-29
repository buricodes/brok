const MONEY = /[£$€¥₹₩₺₽]|\b(USD|EUR|GBP|INR|JPY|CAD|AUD|CHF|SEK|NOK|DKK|PLN|Rs\.?)\b/i;
const LOOKED_AT = 5000;
const NUMBER = /\d[\d.,'’\u00a0\u202f ]{0,30}\d|\d/;
const PRICE = new RegExp(
  `(?:${MONEY.source})\\s*(${NUMBER.source})|(${NUMBER.source})\\s*(?:${MONEY.source})`,
  'i',
);
const COMMAS_FOR_THOUSANDS = /^\d{1,3}(,\d{2,3})*,\d{3}$/;
const DOTS_FOR_THOUSANDS = /^\d{1,3}(\.\d{3})+$/;

function withDecimalComma(digits: string) {
  if (COMMAS_FOR_THOUSANDS.test(digits)) return digits.replaceAll(',', '');
  return digits.replace(',', '.').replaceAll(',', '');
}

function hasDotsForThousands(digits: string, text: string) {
  if (!DOTS_FOR_THOUSANDS.test(digits)) return false;
  return /€|EUR/i.test(text) || digits.split('.').length > 2;
}

function toPlainNumber(digits: string, text: string) {
  const dot = digits.lastIndexOf('.');
  const comma = digits.lastIndexOf(',');
  if (dot >= 0 && comma >= 0)
    return dot > comma ? digits.replaceAll(',', '') : digits.replaceAll('.', '').replace(',', '.');
  if (comma >= 0) return withDecimalComma(digits);
  return hasDotsForThousands(digits, text) ? digits.replaceAll('.', '') : digits;
}

export function numberIn(given: string) {
  const text = given.slice(0, LOOKED_AT);
  const found = PRICE.exec(text)?.[0] ?? NUMBER.exec(text)?.[0];
  if (!found) return null;
  const digits = NUMBER.exec(found)![0].replace(/[\s'’\u00a0\u202f]/g, '');
  const number = parseFloat(toPlainNumber(digits, text));
  return Number.isFinite(number) ? number : null;
}

export const isMoney = (text: string) => MONEY.test(text) && numberIn(text) !== null;

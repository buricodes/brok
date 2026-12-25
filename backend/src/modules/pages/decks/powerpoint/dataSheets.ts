import type pptx from 'pptxgenjs';
import { isNumber, tableSize } from '../../../../../shared/deckDrawing/index.ts';
import { bodyOptions, boxOf, fontPoints, inches } from './sheet.ts';
import type { SlideTable } from '../../types.ts';
import type { Column, Sheet } from './sheet.ts';

type BarChart = { charts: { BAR: pptx.default.CHART_NAME } };

const HEADING_SCALE = 0.78;
const CAPTION = { top: 452, height: 48, size: 17 };
const CHART_ENDS = 496;
const CHART_ENDS_ABOVE_CAPTION = 440;
const CHART_FONT_SIZE = 14;
const NO_LINE = { type: 'none' as const };

function drawCaption({ sheet, slide, style }: Sheet, { left, width }: Column) {
  if (!slide.text) return;
  sheet.addText(slide.text, {
    ...bodyOptions(style),
    ...boxOf(left, CAPTION.top, width, CAPTION.height),
    valign: 'bottom',
    fontSize: fontPoints(CAPTION.size),
  });
}

const isNumberColumn = (table: SlideTable, column: number) =>
  column > 0 && table.rows.every(row => !row[column] || isNumber(row[column]));

export function drawTable(drawn: Sheet, column: Column, top: number) {
  const { sheet, style } = drawn;
  const table = drawn.slide.table!;
  const fontSize = fontPoints(tableSize(table));
  const isNumber = table.head.map((_, index) => isNumberColumn(table, index));
  const cell = (text: string, index: number, more: pptx.default.TableCellProps): pptx.default.TableCell => ({
    text,
    options: {
      align: isNumber[index] ? 'right' : 'left',
      fontFace: style.body,
      fontSize,
      color: style.fg,
      border: [NO_LINE, NO_LINE, { pt: 1, color: style.rule }, NO_LINE],
      margin: [5, 6, 5, 0],
      ...more,
    },
  });
  const heading = { fontSize: fontSize * HEADING_SCALE, color: style.soft };
  const marked = { color: style.hi, bold: true };
  const rows = [
    table.head.map((text, index) => cell(text, index, heading)),
    ...table.rows.map((row, number) =>
      row.map((text, index) => cell(text, index, number === table.mark ? marked : {})),
    ),
  ];
  sheet.addTable(rows, {
    ...boxOf(column.left, top, column.width, 0),
    h: undefined,
    colW: table.head.map(() => inches(column.width) / table.head.length),
  });
  drawCaption(drawn, column);
}

function numberFormat(unit: string) {
  if (/^[£$€¥]$/.test(unit)) return `"${unit}"#,##0.##`;
  if (!unit) return '#,##0.##';
  return unit === '%' ? '#,##0.##"%"' : `#,##0.##" ${unit.replace(/"/g, '')}"`;
}

export function drawBars(document: pptx.default, drawn: Sheet, column: Column, top: number) {
  const { sheet, slide, style } = drawn;
  const bars = slide.bars!;
  const chartEnds = slide.text ? CHART_ENDS_ABOVE_CAPTION : CHART_ENDS;
  const { charts } = document as unknown as BarChart;
  sheet.addChart(charts.BAR, [{ name: slide.title, labels: bars.labels, values: bars.values }], {
    ...boxOf(column.left, top, column.width, chartEnds - top),
    barDir: 'bar',
    chartColors: bars.values.map((_, index) => (index === bars.mark ? style.hi : style.soft)),
    catAxisOrientation: 'maxMin' as never,
    valAxisHidden: true,
    valGridLine: { style: 'none' },
    catAxisLabelColor: style.soft,
    catAxisLabelFontFace: style.body,
    catAxisLabelFontSize: CHART_FONT_SIZE,
    catAxisLineShow: false,
    showValue: true,
    dataLabelColor: style.fg,
    dataLabelFontFace: style.body,
    dataLabelFontSize: CHART_FONT_SIZE,
    dataLabelFormatCode: numberFormat(bars.unit),
    showLegend: false,
    showTitle: false,
    barGapWidthPct: 45,
  });
  drawCaption(drawn, column);
}

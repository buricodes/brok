import { Fragment, type ReactNode } from 'react';
import type { DeckLook, SlideBars, SlideContent, SlideTable } from '@shared/decks.ts';
import { cn } from '@/lib/cn.ts';
import {
  barsSize,
  barWidth,
  coverTitleSize,
  coverWordsSize,
  kindOf,
  numberColumns,
  numberWithUnit,
  quoteSize,
  tableSize,
  titleSize,
  wordsSize,
} from '@shared/deckDrawing/index.ts';

interface SlideProps {
  slide: SlideContent;
  place: number;
  look: DeckLook;
  deckId: string;
}

const em = (size: number) => ({ fontSize: `${size}em` });

export function Slide({ slide, place, look, deckId }: SlideProps) {
  const layout = kindOf(slide, place);
  return (
    <div
      className={cn(
        'dsl rounded-[inherit]',
        `l-${look}`,
        `dq-${layout}`,
        slide.picture && 'dq-pic',
        place % 2 === 1 && 'dq-odd',
      )}
    >
      <div className="dsi">
        {slide.picture && (
          <img
            className="dq-i"
            src={`/brok/app/page-image/${deckId}/${slide.picture}`}
            alt={slide.alt ?? ''}
          />
        )}
        <div className="dq-t">
          {layout === 'cover' && <Cover slide={slide} look={look} />}
          {layout === 'quote' && <Quote slide={slide} />}
          {layout === 'table' && slide.table && <Table slide={slide} table={slide.table} />}
          {layout === 'bars' && slide.bars && <Bars slide={slide} bars={slide.bars} />}
          {layout === 'text' && <Words slide={slide} />}
        </div>
      </div>
    </div>
  );
}

function Cover({ slide, look }: { slide: SlideContent; look: DeckLook }) {
  return (
    <>
      <h1 style={em(coverTitleSize(slide, look))}>{slide.title}</h1>
      {slide.text && <Under size={coverWordsSize(slide)}>{slide.text}</Under>}
    </>
  );
}

function Quote({ slide }: { slide: SlideContent }) {
  return (
    <>
      <h2 className="dq-q" style={em(quoteSize(slide))}>
        {`“${slide.quote ?? ''}”`}
      </h2>
      <Under size={20}>{[slide.title, slide.text].filter(Boolean).join(', ')}</Under>
    </>
  );
}

function Table({ slide, table }: { slide: SlideContent; table: SlideTable }) {
  const isNumbers = numberColumns(table);
  const sideOf = (column: number) => (isNumbers[column] ? 'dq-r' : '');
  return (
    <>
      <Heading slide={slide} />
      <table style={em(tableSize(table))}>
        <tbody>
          <tr>
            {table.head.map((name, column) => (
              <th key={column} className={sideOf(column)}>
                {name}
              </th>
            ))}
          </tr>
          {table.rows.map((row, line) => (
            <tr key={line} className={line === table.mark ? 'dq-hi' : ''}>
              {table.head.map((_, column) => (
                <td key={column} className={sideOf(column)}>
                  {row[column]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {slide.text && <Under size={17}>{slide.text}</Under>}
    </>
  );
}

function Bars({ slide, bars }: { slide: SlideContent; bars: SlideBars }) {
  return (
    <>
      <Heading slide={slide} />
      <div className="dq-b" style={em(barsSize(bars.values.length))}>
        {bars.values.map((value, place) => (
          <div key={place} className={place === bars.mark ? 'dq-hi' : ''}>
            <span>{bars.labels[place]}</span>
            <i>
              <u style={{ width: barWidth(value, bars.values) }} />
            </i>
            <b>{numberWithUnit(value, bars.unit)}</b>
          </div>
        ))}
      </div>
      {slide.text && <Under size={17}>{slide.text}</Under>}
    </>
  );
}

function Words({ slide }: { slide: SlideContent }) {
  const lines = slide.text?.split(/\n+/) ?? [];
  return (
    <>
      <Heading slide={slide} />
      <div className="dq-w" style={em(wordsSize(slide, !slide.picture))}>
        {slide.text && (
          <p>
            {lines.map((line, place) => (
              <Fragment key={place}>
                {place > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </p>
        )}
        {!!slide.points?.length && (
          <ul>
            {slide.points.map((point, place) => (
              <li key={place}>{point}</li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

const Heading = ({ slide }: { slide: SlideContent }) => (
  <h2 style={em(titleSize(slide, !slide.picture))}>{slide.title}</h2>
);

const Under = ({ size, children }: { size: number; children: ReactNode }) => (
  <div className="dq-w" style={em(size)}>
    <p>{children}</p>
  </div>
);

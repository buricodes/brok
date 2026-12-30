import { KEY_SERVICES } from '@shared/keyServices.ts';
import { Logo } from '@/components/Logo.tsx';
import { ButtonShape, RingShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { KeysGrid } from './KeysTable.tsx';
import { JOBS } from './services.ts';

const CELL = 'h-54 border-b border-rule px-0 py-9 text-option font-normal';

export const WaitingKeys = () => (
  <Waiting what="your keys">
    <KeysGrid>
      {KEY_SERVICES.map(({ id, name, does }, row) => (
        <tr key={id} style={{ '--row': row }}>
          <th scope="row" className={`${CELL} text-start`}>
            <div className="flex items-center gap-12">
              <Logo name={name} />
              <div className="min-w-0">
                <b className="font-strong">{name}</b>
                <small className="block text-note">
                  <Words sizes={[20, 34]} />
                </small>
              </div>
            </div>
          </th>
          {JOBS.map(([job]) => (
            <td key={job} className={`${CELL} text-center`}>
              {does.includes(job) && <RingShape size={18} />}
            </td>
          ))}
          <td className={`${CELL} text-end`}>
            <ShapeRow row={row}>
              <ButtonShape width={52} />
            </ShapeRow>
          </td>
        </tr>
      ))}
    </KeysGrid>
  </Waiting>
);

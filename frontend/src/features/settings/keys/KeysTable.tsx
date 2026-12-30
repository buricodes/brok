import type { PropsWithChildren } from 'react';
import type { KeyService } from '@shared/keys.ts';
import { KeyRow, type KeyRowActions } from './KeyRow.tsx';
import { JOBS, withAddedFirst } from './services.ts';

const HEADING = 'border-b border-rule py-8 text-label leading-20 font-medium text-dim';

interface KeysTableProps extends KeyRowActions {
  services: KeyService[];
  added: string;
  opened: string;
}

export function KeysTable({ services, added, opened, ...actions }: KeysTableProps) {
  return (
    <KeysGrid>
      {withAddedFirst(services).map(service => (
        <KeyRow
          key={service.id}
          service={service}
          isJustAdded={service.id === added}
          isOpen={service.id === opened}
          {...actions}
        />
      ))}
    </KeysGrid>
  );
}

export function KeysGrid({ children }: PropsWithChildren) {
  return (
    <div className="max-roomy:overflow-x-auto">
      <table className="mt-10 w-full table-fixed border-separate border-spacing-0 max-roomy:min-w-620">
        <thead>
          <tr>
            <th scope="col" className={`${HEADING} w-[35%] px-0 text-start`}>
              Service
            </th>
            {JOBS.map(([job, name]) => (
              <th key={job} scope="col" className={`${HEADING} w-[11%] px-0 text-center`}>
                {name}
              </th>
            ))}
            <th scope="col" className={`${HEADING} w-[21%] px-0 text-end`}>
              <span className="unseen">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="[&>tr:last-child>*]:border-b-0">{children}</tbody>
      </table>
    </div>
  );
}

/**
 * Small sync indicator: how many changes are waiting to reach the server and
 * how many could not be sent. Shows nothing when everything is synced.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';

import { Stack } from '../../../design-system';
import { Notice } from '../../../shared/components/notice';
import {
  failedChangesMessage,
  pendingChangesMessage,
  syncingChangesMessage,
} from './offline-messages';
import { useOutboxStatus } from './use-outbox-status';

export const OutboxStatusPanel = (): ReactElement | null => {
  const { pending, sending, failed, isSyncing } = useOutboxStatus();
  const waiting = pending + sending;
  if (waiting === 0 && failed === 0) {
    return null;
  }
  return (
    <Stack gap="2">
      {waiting > 0 ? (
        <Notice
          compact
          tone="info"
          message={isSyncing ? syncingChangesMessage(waiting) : pendingChangesMessage(waiting)}
        />
      ) : null}
      {failed > 0 ? <Notice compact tone="warning" message={failedChangesMessage(failed)} /> : null}
    </Stack>
  );
};

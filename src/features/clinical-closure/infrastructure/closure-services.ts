/**
 * Composition root for the clinical-closure and audit feature backed by the
 * shared SQLCipher database.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { randomUUID } from 'expo-crypto';

import { getOfflineServices } from '../../offline/infrastructure/offline-services';
import { createClosureAuditService } from '../application/closure-audit-service';
import { createSqliteClosureAuditRepository } from './sqlite-closure-audit-repository';

let cachedServicePromise: Promise<ReturnType<typeof createClosureAuditService>> | null = null;

export const getClosureAuditService = async (): Promise<
  ReturnType<typeof createClosureAuditService>
> => {
  cachedServicePromise ??= getOfflineServices()
    .getDatabase()
    .then((db) =>
      createClosureAuditService({
        repository: createSqliteClosureAuditRepository(db),
        generateUuid: randomUUID,
        nowIso: () => new Date().toISOString(),
      }),
    );
  return cachedServicePromise;
};

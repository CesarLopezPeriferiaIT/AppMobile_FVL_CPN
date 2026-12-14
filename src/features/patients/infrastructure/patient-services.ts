/**
 * Composition root for the pseudonymized patients feature backed by the
 * shared encrypted SQLCipher database.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { randomUUID } from 'expo-crypto';

import { getOfflineServices } from '../../offline/infrastructure/offline-services';
import { createPatientService } from '../application/patient-service';
import { createSqlitePatientRepository } from './sqlite-patient-repository';

let cachedServicePromise: Promise<ReturnType<typeof createPatientService>> | null = null;

export const getPatientService = async (): Promise<ReturnType<typeof createPatientService>> => {
  cachedServicePromise ??= getOfflineServices()
    .getDatabase()
    .then((db) =>
      createPatientService({
        repository: createSqlitePatientRepository(db),
        nowIso: () => new Date().toISOString(),
        generateUuid: randomUUID,
      }),
    );
  return cachedServicePromise;
};

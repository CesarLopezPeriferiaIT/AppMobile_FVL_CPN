/**
 * Stable id of this app installation for the CPN sync contract (`installationId`
 * of each batch). Generated once and kept in SecureStore; it is not a secret and
 * carries no personal data.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { SecureStorage } from '../../../core/storage/secure-storage';

export const SYNC_INSTALLATION_ID_KEY = 'fvl.cpn.sync-installation-id';

export const createSyncInstallationId = (
  storage: SecureStorage,
  newId: () => string,
): (() => Promise<string>) => {
  let cached: string | null = null;
  return async () => {
    if (cached) {
      return cached;
    }
    const stored = await storage.getItem(SYNC_INSTALLATION_ID_KEY);
    if (stored) {
      cached = stored;
      return stored;
    }
    const created = newId();
    await storage.setItem(SYNC_INSTALLATION_ID_KEY, created);
    cached = created;
    return created;
  };
};

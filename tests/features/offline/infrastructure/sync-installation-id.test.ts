/**
 * The installation id of the CPN batches is created once and reused.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  createSyncInstallationId,
  SYNC_INSTALLATION_ID_KEY,
} from '../../../../src/features/offline/infrastructure/sync-installation-id';
import { createFakeSecureStorage } from '../../../support/fakes';

describe('createSyncInstallationId', () => {
  it('creates the id once, stores it and returns the same value afterwards', async () => {
    const storage = createFakeSecureStorage();
    const newId = jest.fn(() => 'inst-1');
    const id = createSyncInstallationId(storage, newId);
    expect(await id()).toBe('inst-1');
    expect(await id()).toBe('inst-1');
    expect(await createSyncInstallationId(storage, () => 'otro')()).toBe('inst-1');
    expect(newId).toHaveBeenCalledTimes(1);
    expect(await storage.getItem(SYNC_INSTALLATION_ID_KEY)).toBe('inst-1');
  });
});

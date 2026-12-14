/**
 * Unit tests for versioned Terms & Conditions idempotency and non-blocking
 * PostLoginBootstrapService orchestration.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { createPostLoginBootstrapService } from '../../../../src/features/authentication/application/post-login-bootstrap';
import {
  createTermsService,
  type TermsStorePort,
  type TermsVersionRecord,
} from '../../../../src/features/authentication/application/terms-service';

const SEED_VERSION: TermsVersionRecord = {
  id: 'tyc-v1.0.0',
  version: '1.0.0',
  vigenteDesde: '2026-01-01T00:00:00Z',
  documentoUri: 'local://tyc/v1.0.0',
  huellaSha256: 'abc123',
};

const createMemoryTermsStore = (): {
  readonly store: TermsStorePort;
  readonly acceptances: Set<string>;
  readonly recordCalls: number[];
} => {
  const acceptances = new Set<string>();
  const recordCalls: number[] = [];
  const store: TermsStorePort = {
    getActiveVersion: async () => SEED_VERSION,
    ensureDefaultSeedVersion: async () => SEED_VERSION,
    hasUserAccepted: async (userId, versionId) => acceptances.has(`${userId}:${versionId}`),
    recordAcceptanceAtomic: async ({ userId, versionId }) => {
      recordCalls.push(1);
      acceptances.add(`${userId}:${versionId}`);
    },
  };
  return { store, acceptances, recordCalls };
};

describe('TermsService', () => {
  it('returns pending terms before acceptance and is idempotent across repeated acceptances', async () => {
    const { store, recordCalls } = createMemoryTermsStore();
    const service = createTermsService({
      store,
      nowIso: () => '2026-12-07T10:00:00Z',
      generateId: () => 'op-1',
    });

    expect(await service.getPendingTerms('user-1')).toEqual(SEED_VERSION);

    await service.acceptActiveTerms('user-1');
    await service.acceptActiveTerms('user-1');

    expect(recordCalls).toHaveLength(1);
    expect(await service.getPendingTerms('user-1')).toBeNull();
  });
});

describe('PostLoginBootstrapService', () => {
  it('isolates rules sync errors without blocking pending terms detection', async () => {
    const outboxTrigger = jest.fn(async () => undefined);
    const service = createPostLoginBootstrapService({
      syncRulesOnLogin: async () => {
        throw new Error('network down');
      },
      getPendingTerms: async () => SEED_VERSION,
      triggerOutboxSync: outboxTrigger,
    });

    const result = await service.runAfterLogin('user-1');
    expect(result.rulesSync).toEqual({ status: 'error_isolated' });
    expect(result.pendingTerms).toEqual(SEED_VERSION);
    expect(outboxTrigger).toHaveBeenCalledTimes(1);
  });

  it('returns synced rules outcome and null pending terms when already accepted', async () => {
    const service = createPostLoginBootstrapService({
      syncRulesOnLogin: async () => ({
        status: 'updated',
        activeVersion: '2.0.0',
        deferredForOpenVisit: false,
      }),
      getPendingTerms: async () => null,
    });

    const result = await service.runAfterLogin('user-2');
    expect(result.rulesSync).toEqual({
      status: 'updated',
      activeVersion: '2.0.0',
      deferredForOpenVisit: false,
    });
    expect(result.pendingTerms).toBeNull();
  });
});

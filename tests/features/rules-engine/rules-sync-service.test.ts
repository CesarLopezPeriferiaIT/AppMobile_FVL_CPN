/**
 * Unit and PBT tests for RulesSyncService: seed hydration, post-login backend fetch,
 * SHA-256 tamper rejection, open-visit deferral, and offline fallback.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import crypto from 'node:crypto';
import fc from 'fast-check';

import {
  createRulesSyncService,
  type RemoteRulesBundlePayload,
  type RulesStorePort,
  type StoredRulesBundle,
} from '../../../src/features/rules-engine';
import seedJson from '../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

/** Versión de la semilla empaquetada (v1.1.0 desde la propagación del póster clínico). */
const SEED_VERSION = seedJson.meta.version;

const sha256 = async (content: string): Promise<string> =>
  crypto.createHash('sha256').update(content, 'utf8').digest('hex');

const createInMemoryRulesStore = (openVisit = false): RulesStorePort & {
  readonly savedCount: () => number;
} => {
  let active: StoredRulesBundle | null = null;
  const byId = new Map<string, StoredRulesBundle>();
  let saves = 0;

  return {
    savedCount: () => saves,
    getActiveBundle: async () => active,
    getBundleByVersionId: async (id) => byId.get(id) ?? null,
    hasOpenVisit: async () => openVisit,
    saveBundleAtomic: async (payload, activateImmediately) => {
      saves += 1;
      const stored: StoredRulesBundle = {
        contenidoVersionId: payload.meta.contenidoVersionId,
        parametroVersionId: payload.meta.parametroVersion.id,
        version: payload.meta.rulesVersion,
        huellaSha256: payload.meta.sha256Hex,
        publicadoEn: payload.meta.publishedAt,
        reglas: JSON.parse(payload.manifiestoJson),
      };
      byId.set(stored.contenidoVersionId, stored);
      if (activateImmediately) {
        active = stored;
      }
    },
  };
};

describe('RulesSyncService', () => {
  it('hydrates offline seed idempotently on first boot and falls back safely when offline', async () => {
    const store = createInMemoryRulesStore();
    const service = createRulesSyncService({
      store,
      remote: { fetchActiveVersionMeta: async () => null, fetchBundle: async () => null },
      sha256,
    });

    const first = await service.ensureSeedLoaded();
    const second = await service.ensureSeedLoaded();
    expect(first.version).toBe(SEED_VERSION);
    expect(second.contenidoVersionId).toBe(first.contenidoVersionId);
    expect(store.savedCount()).toBe(1);

    const syncRes = await service.syncRulesOnLogin();
    expect(syncRes).toEqual({
      status: 'fallback_local',
      activeVersion: SEED_VERSION,
      reason: 'backend_unavailable',
    });
  });

  it('downloads, validates, and activates a new rules version on login (and defers activation if a visit is open)', async () => {
    const updatedJson = JSON.stringify({
      ...seedJson,
      meta: { ...seedJson.meta, version: '1.2.0' },
    });
    const hash = await sha256(updatedJson);
    const remotePayload: RemoteRulesBundlePayload = {
      meta: {
        contenidoVersionId: '00000000-0000-4000-8000-00000000c120',
        rulesVersion: '1.2.0',
        publishedAt: '2026-12-07T10:00:00Z',
        sha256Hex: hash,
        allowsEmergencyMode: true,
        parametroVersion: {
          id: '00000000-0000-4000-8000-000000000010',
          version: 'CPN_2026_2',
          effectiveFrom: '2026-12-07T00:00:00Z',
          sha256Hex: hash,
        },
      },
      manifiestoJson: updatedJson,
      parametros: [],
      municipiosEndemia: [],
    };

    const store = createInMemoryRulesStore(true);
    const service = createRulesSyncService({
      store,
      remote: {
        fetchActiveVersionMeta: async () => remotePayload.meta,
        fetchBundle: async () => remotePayload,
      },
      sha256,
    });

    const result = await service.syncRulesOnLogin();
    expect(result).toEqual({
      status: 'updated',
      activeVersion: '1.2.0',
      deferredForOpenVisit: true,
    });
    // La visita abierta mantiene la versión de la semilla activa hasta cerrarse.
    expect((await service.getActiveRulesBundle()).version).toBe(SEED_VERSION);
    expect((await service.getRulesBundleByVersionId(remotePayload.meta.contenidoVersionId))?.version).toBe('1.2.0');
  });

  it('PBT: rejects any tampered rules payload whose SHA-256 does not match without corrupting SQLite', async () => {
    const validJson = JSON.stringify(seedJson);
    const validHash = await sha256(validJson);

    await fc.assert(
      fc.asyncProperty(fc.string({ minLength: 1, maxLength: 10 }), async (noise) => {
        const store = createInMemoryRulesStore(false);
        const service = createRulesSyncService({
          store,
          remote: {
            fetchActiveVersionMeta: async () => ({
              contenidoVersionId: '00000000-0000-4000-8000-00000000c999',
              rulesVersion: '9.9.9',
              publishedAt: '2026-12-07T10:00:00Z',
              sha256Hex: validHash,
              allowsEmergencyMode: true,
              parametroVersion: {
                id: '00000000-0000-4000-8000-000000000999',
                version: 'TAMPER',
                effectiveFrom: null,
                sha256Hex: validHash,
              },
            }),
            fetchBundle: async () => ({
              meta: {
                contenidoVersionId: '00000000-0000-4000-8000-00000000c999',
                rulesVersion: '9.9.9',
                publishedAt: '2026-12-07T10:00:00Z',
                sha256Hex: validHash,
                allowsEmergencyMode: true,
                parametroVersion: {
                  id: '00000000-0000-4000-8000-000000000999',
                  version: 'TAMPER',
                  effectiveFrom: null,
                  sha256Hex: validHash,
                },
              },
              manifiestoJson: `${validJson}${noise}`,
              parametros: [],
              municipiosEndemia: [],
            }),
          },
          sha256,
        });

        const res = await service.syncRulesOnLogin();
        expect(res.status).toBe('fallback_local');
        expect((await service.getActiveRulesBundle()).version).toBe(SEED_VERSION);
      }),
      { numRuns: 15 },
    );
  });
});

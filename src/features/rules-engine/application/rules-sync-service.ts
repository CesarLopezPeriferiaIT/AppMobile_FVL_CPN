/**
 * Orchestrates post-login download, triple validation (SHA-256, Zod schema, and
 * deterministic smoke test), SQLite persistence, and offline seed fallback for
 * the CPN clinical rules JSON.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { z } from 'zod';

import { evaluateClinicalScreen } from '../domain/clinical-rule-evaluator';
import type { ConjuntoReglas } from '../domain/engine/tipos';
import seedJson from '../infrastructure/seed/reglas_cpn.seed.json';
import type {
  RemoteRulesBundlePayload,
  RemoteRulesRepositoryPort,
  RulesStorePort,
  Sha256Hasher,
  StoredRulesBundle,
} from './rules-ports';

const SEED_CONTENT_VERSION_ID = '00000000-0000-4000-8000-00000000c100';
const SEED_PARAMETER_VERSION_ID = '00000000-0000-4000-8000-000000000002';

const RulesBundleSchema = z.object({
  meta: z.object({
    nombre: z.string().min(1),
    version: z.string().min(1),
    fecha: z.string().min(1),
    nodosTerminales: z.array(z.string().min(1)).min(1),
  }),
  pantallas: z.array(z.object({ id: z.string().min(1) })).min(1),
  variables: z.record(z.string(), z.unknown()),
  reglas: z
    .array(
      z.object({
        id: z.string().min(1),
        pantalla: z.string().min(1),
        prioridad: z.number(),
        esPorDefecto: z.boolean(),
      }),
    )
    .min(1),
});

export type RulesSyncOutcome =
  | { readonly status: 'up_to_date'; readonly activeVersion: string }
  | { readonly status: 'updated'; readonly activeVersion: string; readonly deferredForOpenVisit: boolean }
  | { readonly status: 'fallback_local'; readonly activeVersion: string; readonly reason: string };

export const validateRulesBundleIntegrity = async (
  manifiestoJson: string,
  expectedSha256Hex: string,
  sha256: Sha256Hasher,
): Promise<{ readonly ok: true; readonly parsed: ConjuntoReglas } | { readonly ok: false; readonly reason: string }> => {
  const actualHash = (await sha256(manifiestoJson)).toLowerCase();
  if (actualHash !== expectedSha256Hex.toLowerCase()) {
    return { ok: false, reason: 'sha256_mismatch' };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(manifiestoJson);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  const schemaCheck = RulesBundleSchema.safeParse(parsedRaw);
  if (!schemaCheck.success) {
    return { ok: false, reason: 'invalid_schema' };
  }

  const parsed = parsedRaw as ConjuntoReglas;
  // Verificación de humo determinista sobre P01 para asegurar que el evaluador funciona sin errores.
  try {
    const smoke = evaluateClinicalScreen(
      'P01',
      {
        sospecha_embarazo_confirmada: true,
        solicita_ive: false,
        fecha_nacimiento: '1998-06-15',
        fum: '2026-09-20',
      },
      parsed,
      { omitirValidacion: true },
    );
    if (!smoke.siguientePantalla) {
      return { ok: false, reason: 'smoke_test_empty_navigation' };
    }
  } catch {
    return { ok: false, reason: 'smoke_test_exception' };
  }

  return { ok: true, parsed };
};

export const createRulesSyncService = (deps: {
  readonly store: RulesStorePort;
  readonly remote: RemoteRulesRepositoryPort;
  readonly sha256: Sha256Hasher;
}) => {
  const ensureSeedLoaded = async (): Promise<StoredRulesBundle> => {
    const existing = await deps.store.getActiveBundle();
    if (existing) {
      return existing;
    }
    const manifiestoJson = JSON.stringify(seedJson);
    const huella = await deps.sha256(manifiestoJson);
    const seedTyped = seedJson as unknown as ConjuntoReglas;
    const seedPayload: RemoteRulesBundlePayload = {
      meta: {
        contenidoVersionId: SEED_CONTENT_VERSION_ID,
        rulesVersion: seedTyped.meta.version,
        publishedAt: seedTyped.meta.fecha,
        sha256Hex: huella,
        allowsEmergencyMode: true,
        parametroVersion: {
          id: SEED_PARAMETER_VERSION_ID,
          version: `SEED_${seedTyped.meta.version}`,
          effectiveFrom: seedTyped.meta.fecha,
          sha256Hex: huella,
        },
      },
      manifiestoJson,
      parametros: [],
      municipiosEndemia: seedTyped.catalogos.municipiosDane.flatMap((m) => [
        {
          municipioCodigo: m.codigo,
          condicion: 'MALARIA' as const,
          endemico: m.endemicoMalaria,
          referencia: 'SEED_DANE',
        },
        {
          municipioCodigo: m.codigo,
          condicion: 'CHAGAS' as const,
          endemico: m.endemicoChagas,
          referencia: 'SEED_DANE',
        },
      ]),
    };
    await deps.store.saveBundleAtomic(seedPayload, true);
    const loaded = await deps.store.getActiveBundle();
    if (!loaded) {
      throw new Error('RULES_SEED_HYDRATION_FAILED');
    }
    return loaded;
  };

  const syncRulesOnLogin = async (): Promise<RulesSyncOutcome> => {
    const current = await ensureSeedLoaded();
    try {
      const remoteMeta = await deps.remote.fetchActiveVersionMeta();
      if (!remoteMeta) {
        return {
          status: 'fallback_local',
          activeVersion: current.version,
          reason: 'backend_unavailable',
        };
      }
      if (
        remoteMeta.rulesVersion === current.version &&
        remoteMeta.sha256Hex.toLowerCase() === current.huellaSha256.toLowerCase()
      ) {
        return { status: 'up_to_date', activeVersion: current.version };
      }

      const bundle = await deps.remote.fetchBundle(remoteMeta.rulesVersion);
      if (!bundle) {
        return {
          status: 'fallback_local',
          activeVersion: current.version,
          reason: 'bundle_download_empty',
        };
      }

      const check = await validateRulesBundleIntegrity(
        bundle.manifiestoJson,
        bundle.meta.sha256Hex,
        deps.sha256,
      );
      if (!check.ok) {
        return {
          status: 'fallback_local',
          activeVersion: current.version,
          reason: check.reason,
        };
      }

      const openVisit = await deps.store.hasOpenVisit();
      await deps.store.saveBundleAtomic(bundle, !openVisit);
      return {
        status: 'updated',
        activeVersion: bundle.meta.rulesVersion,
        deferredForOpenVisit: openVisit,
      };
    } catch {
      return {
        status: 'fallback_local',
        activeVersion: current.version,
        reason: 'network_or_unexpected_error',
      };
    }
  };

  return {
    ensureSeedLoaded,
    getActiveRulesBundle: ensureSeedLoaded,
    getRulesBundleByVersionId: deps.store.getBundleByVersionId,
    syncRulesOnLogin,
  };
};

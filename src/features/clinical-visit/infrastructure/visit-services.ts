/**
 * Composition root for the clinical-visit feature, connecting the shared
 * SQLCipher database, SqliteRulesStore (with embedded seed fallback), and
 * ClinicalVisitOrchestrationService.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { randomUUID } from 'expo-crypto';

import { getOfflineServices } from '../../offline/infrastructure/offline-services';
import type { ConjuntoReglas } from '../../rules-engine/domain/engine/tipos';
import seedRulesJson from '../../rules-engine/infrastructure/seed/reglas_cpn.seed.json';
import { createSqliteRulesStore } from '../../rules-engine/infrastructure/sqlite-rules-store';
import {
  createVisitOrchestrationService,
  type ActiveRulesBundle,
  type PinnedRulesProviderPort,
} from '../application/visit-orchestration-service';
import { createSqliteVisitRepository } from './sqlite-visit-repository';
import {
  SEED_CONTENT_VERSION_ID,
  SEED_PARAMETER_VERSION_ID,
} from '../../rules-engine/domain/seed-version-ids';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;
// Mismos ids que publica el servidor para estas reglas (registrados en mat_parametro_version).
const SEED_PARAM_VERSION_ID = SEED_PARAMETER_VERSION_ID;

let cachedServicePromise: Promise<ReturnType<typeof createVisitOrchestrationService>> | null = null;

export const getVisitOrchestrationService = async (): Promise<
  ReturnType<typeof createVisitOrchestrationService>
> => {
  cachedServicePromise ??= getOfflineServices()
    .getDatabase()
    .then(async (db) => {
      // Garantizamos la fila semilla en mat_parametro_version y mat_contenido_version para claves foráneas.
      await db.run(
        `INSERT OR IGNORE INTO mat_parametro_version (id, app, version, vigente_desde, huella_sha256, fuente)
         VALUES (?, 'CPN', ?, ?, 'seed-local', 'SEED_LOCAL')`,
        [SEED_PARAM_VERSION_ID, SEED_RULES.meta.version, SEED_RULES.meta.fecha],
      );
      await db.run(
        `INSERT OR IGNORE INTO mat_contenido_version
          (id, app, modulo, version, formato, manifiesto_json, huella_sha256, permite_emergencia, publicado_en, parametro_version_id, es_activa)
         VALUES (?, 'CPN', 'MOTOR_REGLAS_CPN', ?, 'JSON', ?, 'seed-local', 1, ?, ?, 1)`,
        [
          SEED_CONTENT_VERSION_ID,
          SEED_RULES.meta.version,
          JSON.stringify(SEED_RULES),
          SEED_RULES.meta.fecha,
          SEED_PARAM_VERSION_ID,
        ],
      );

      const rulesStore = createSqliteRulesStore(db);
      const rulesProvider: PinnedRulesProviderPort = {
        getActiveRulesBundle: async (): Promise<ActiveRulesBundle> => {
          const active = await rulesStore.getActiveBundle();
          if (active) {
            return {
              parametroVersionId: active.parametroVersionId,
              contenidoVersionId: active.contenidoVersionId,
              reglas: active.reglas,
            };
          }
          return {
            parametroVersionId: SEED_PARAM_VERSION_ID,
            contenidoVersionId: SEED_CONTENT_VERSION_ID,
            reglas: SEED_RULES,
          };
        },
        getPinnedRulesBundle: async (contenidoVersionId: string): Promise<ActiveRulesBundle> => {
          const byId = await rulesStore.getBundleByVersionId(contenidoVersionId);
          if (byId) {
            return {
              parametroVersionId: byId.parametroVersionId,
              contenidoVersionId: byId.contenidoVersionId,
              reglas: byId.reglas,
            };
          }
          return {
            parametroVersionId: SEED_PARAM_VERSION_ID,
            contenidoVersionId: SEED_CONTENT_VERSION_ID,
            reglas: SEED_RULES,
          };
        },
      };

      return createVisitOrchestrationService({
        repository: createSqliteVisitRepository(db),
        rulesProvider,
        generateUuid: randomUUID,
        nowIso: () => new Date().toISOString(),
      });
    });

  return cachedServicePromise;
};

/**
 * SQLite repository for versioned CPN clinical rule bundles and parameters.
 * Uses strictly parameterized queries against the encrypted SQLCipher database.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { SqlDatabase } from '../../offline/infrastructure/sql-database';
import type { ConjuntoReglas } from '../domain/engine/tipos';
import type {
  RemoteRulesBundlePayload,
  RulesStorePort,
  StoredRulesBundle,
} from '../application/rules-ports';

type ContentRow = {
  readonly id: string;
  readonly parametro_version_id: string;
  readonly version: string;
  readonly huella_sha256: string;
  readonly publicado_en: string;
  readonly manifiesto_json: string;
};

const toStoredBundle = (row: ContentRow): StoredRulesBundle => ({
  contenidoVersionId: row.id,
  parametroVersionId: row.parametro_version_id,
  version: row.version,
  huellaSha256: row.huella_sha256,
  publicadoEn: row.publicado_en,
  reglas: JSON.parse(row.manifiesto_json) as ConjuntoReglas,
});

export const createSqliteRulesStore = (db: SqlDatabase): RulesStorePort => ({
  getActiveBundle: async () => {
    const row = await db.first<ContentRow>(
      `SELECT id, parametro_version_id, version, huella_sha256, publicado_en, manifiesto_json
       FROM mat_contenido_version
       WHERE app = 'CPN' AND modulo = 'MOTOR_REGLAS_CPN' AND es_activa = 1
       LIMIT 1`,
    );
    return row ? toStoredBundle(row) : null;
  },

  getBundleByVersionId: async (contenidoVersionId) => {
    const row = await db.first<ContentRow>(
      `SELECT id, parametro_version_id, version, huella_sha256, publicado_en, manifiesto_json
       FROM mat_contenido_version
       WHERE id = ?
       LIMIT 1`,
      [contenidoVersionId],
    );
    return row ? toStoredBundle(row) : null;
  },

  hasOpenVisit: async () => {
    const row = await db.first<{ readonly total: number }>(
      `SELECT COUNT(1) AS total FROM mat_visita WHERE app = 'CPN' AND fin_en IS NULL`,
    );
    return (row?.total ?? 0) > 0;
  },

  saveBundleAtomic: async (payload, activateImmediately) => {
    const { meta, manifiestoJson, parametros, municipiosEndemia } = payload;
    await db.transaction(async () => {
      await db.run(
        `INSERT OR REPLACE INTO mat_parametro_version
         (id, app, version, vigente_desde, huella_sha256, fuente)
         VALUES (?, 'CPN', ?, ?, ?, ?)`,
        [
          meta.parametroVersion.id,
          meta.parametroVersion.version,
          meta.parametroVersion.effectiveFrom,
          meta.parametroVersion.sha256Hex,
          'CPN_BACKEND_SYNC',
        ],
      );

      for (const param of parametros) {
        await db.run(
          `INSERT OR REPLACE INTO mat_parametro_valor
           (version_id, codigo, numero, texto, unidad, referencia)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            meta.parametroVersion.id,
            param.codigo,
            param.numero,
            param.texto,
            param.unidad,
            param.referencia,
          ],
        );
      }

      for (const item of municipiosEndemia) {
        await db.run(
          `INSERT OR REPLACE INTO mat_municipio_endemia
           (version_id, municipio_codigo, condicion, endemico, referencia)
           VALUES (?, ?, ?, ?, ?)`,
          [
            meta.parametroVersion.id,
            item.municipioCodigo,
            item.condicion,
            item.endemico ? 1 : 0,
            item.referencia,
          ],
        );
      }

      if (activateImmediately) {
        await db.run(
          `UPDATE mat_contenido_version
           SET es_activa = 0
           WHERE app = 'CPN' AND modulo = 'MOTOR_REGLAS_CPN'`,
        );
      }

      await db.run(
        `INSERT OR REPLACE INTO mat_contenido_version
         (id, app, modulo, version, formato, manifiesto_json, huella_sha256, permite_emergencia, publicado_en, parametro_version_id, es_activa)
         VALUES (?, 'CPN', 'MOTOR_REGLAS_CPN', ?, 'JSON', ?, ?, ?, ?, ?, ?)`,
        [
          meta.contenidoVersionId,
          meta.rulesVersion,
          manifiestoJson,
          meta.sha256Hex,
          meta.allowsEmergencyMode ? 1 : 0,
          meta.publishedAt,
          meta.parametroVersion.id,
          activateImmediately ? 1 : 0,
        ],
      );
    });
  },
});

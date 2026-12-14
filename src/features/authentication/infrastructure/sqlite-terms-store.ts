/**
 * SQLite store for versioned Terms & Conditions and transactional outbox queueing.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { SqlDatabase } from '../../offline/infrastructure/sql-database';
import type { TermsStorePort, TermsVersionRecord } from '../application/terms-service';

const DEFAULT_TERMS: TermsVersionRecord = {
  id: '00000000-0000-4000-8000-00000000t100',
  version: '1.0.0',
  vigenteDesde: '2026-12-01T00:00:00.000Z',
  documentoUri: 'fvl://legal/habeas-data-cpn-v1',
  huellaSha256: 'a'.repeat(64),
};

type TermsRow = {
  readonly id: string;
  readonly version: string;
  readonly vigente_desde: string;
  readonly documento_uri: string;
  readonly huella_sha256: string;
};

export const createSqliteTermsStore = (db: SqlDatabase): TermsStorePort => {
  const getActiveVersion = async (): Promise<TermsVersionRecord | null> => {
    const row = await db.first<TermsRow>(
      `SELECT id, version, vigente_desde, documento_uri, huella_sha256
       FROM mat_termino_version
       ORDER BY vigente_desde DESC
       LIMIT 1`,
    );
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      version: row.version,
      vigenteDesde: row.vigente_desde,
      documentoUri: row.documento_uri,
      huellaSha256: row.huella_sha256,
    };
  };

  return {
    getActiveVersion,
    ensureDefaultSeedVersion: async () => {
      const existing = await getActiveVersion();
      if (existing) {
        return existing;
      }
      await db.run(
        `INSERT OR IGNORE INTO mat_termino_version
         (id, version, vigente_desde, documento_uri, huella_sha256)
         VALUES (?, ?, ?, ?, ?)`,
        [
          DEFAULT_TERMS.id,
          DEFAULT_TERMS.version,
          DEFAULT_TERMS.vigenteDesde,
          DEFAULT_TERMS.documentoUri,
          DEFAULT_TERMS.huellaSha256,
        ],
      );
      return DEFAULT_TERMS;
    },
    hasUserAccepted: async (userId, versionId) => {
      const row = await db.first<{ readonly total: number }>(
        `SELECT COUNT(1) AS total
         FROM mat_termino_aceptacion
         WHERE usuario_id = ? AND termino_version_id = ?`,
        [userId, versionId],
      );
      return (row?.total ?? 0) > 0;
    },
    recordAcceptanceAtomic: async ({ userId, versionId, acceptedAtIso, operationId }) => {
      const nowMs = Date.now();
      const payload = JSON.stringify({
        usuarioId: userId,
        terminoVersionId: versionId,
        aceptadoEn: acceptedAtIso,
      });
      await db.transaction(async () => {
        await db.run(
          `INSERT OR IGNORE INTO mat_termino_aceptacion
           (usuario_id, termino_version_id, aceptado_en)
           VALUES (?, ?, ?)`,
          [userId, versionId, acceptedAtIso],
        );
        await db.run(
          `INSERT INTO outbox
           (id, entity, operation, payload, idempotency_key, status, attempts, created_at, next_attempt_at, sync_order)
           VALUES (?, 'TERMINO_ACEPTACION', 'create', ?, ?, 'pending', 0, ?, ?, 1)`,
          [operationId, payload, operationId, nowMs, nowMs],
        );
      });
    },
  };
};

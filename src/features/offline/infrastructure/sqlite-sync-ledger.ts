/**
 * SQLite implementation of the sync ledger: keeps the server row version in
 * `base_rowversion` and moves `sync_status` to 'SYNCED' once no outbox entry
 * still carries changes for that row. Table names come only from the fixed
 * list of the CPN contract, never from data.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { SyncLedger } from '../application/process-cpn-outbox';
import {
  CPN_LOCAL_TABLES,
  CPN_TABLE_OWNERS,
  type CpnLocalTable,
} from '../domain/cpn-sync-operation';
import type { SqlDatabase } from './sql-database';

// mat_evento no tiene base_rowversion: es inmutable y el servidor no la versiona.
const VERSIONED: ReadonlySet<CpnLocalTable> = new Set([
  'mat_paciente',
  'mat_gestacion',
  'mat_episodio',
  'mat_visita',
]);

const assertTable = (table: string): CpnLocalTable => {
  const found = CPN_LOCAL_TABLES.find((t) => t === table);
  if (!found) {
    throw new Error(`Unknown sync table: ${table}`);
  }
  return found;
};

export const createSqliteSyncLedger = (getDatabase: () => Promise<SqlDatabase>): SyncLedger => ({
  baseRowVersion: async (ref) => {
    const table = assertTable(ref.table);
    if (!VERSIONED.has(table)) {
      return null;
    }
    const db = await getDatabase();
    const row = await db.first<{ readonly base_rowversion: string | null }>(
      `SELECT base_rowversion FROM ${table} WHERE id = ?`,
      [ref.id],
    );
    return row?.base_rowversion ?? null;
  },

  markSynced: async (refs, rowVersionHex) => {
    const db = await getDatabase();
    for (const ref of refs) {
      const table = assertTable(ref.table);
      if (ref.primary && rowVersionHex && VERSIONED.has(table)) {
        await db.run(`UPDATE ${table} SET base_rowversion = ? WHERE id = ?`, [
          rowVersionHex,
          ref.id,
        ]);
      }
      const owners = CPN_TABLE_OWNERS[table];
      const placeholders = owners.map(() => '?').join(', ');
      // Sigue pendiente mientras otra entrada de la cola (por ejemplo, el cierre de la visita) la mencione.
      await db.run(
        `UPDATE ${table} SET sync_status = 'SYNCED'
         WHERE id = ?
           AND NOT EXISTS (
             SELECT 1 FROM outbox WHERE entity IN (${placeholders}) AND instr(payload, ?) > 0
           )`,
        [ref.id, ...owners, ref.id],
      );
    }
  },
});

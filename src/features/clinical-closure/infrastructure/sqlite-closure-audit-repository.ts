/**
 * SQLCipher repository for visit closure, obstetric/neonatal outcomes,
 * SIVIGILA tracking, and strictly append-only audit logging.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { SqlDatabase } from '../../offline/infrastructure/sql-database';
import type {
  AlertRowItem,
  AuditEntryItem,
  ClosureAuditRepositoryPort,
  ReferralRowItem,
  SivigilaItem,
} from '../application/closure-audit-service';

export const createSqliteClosureAuditRepository = (
  db: SqlDatabase,
): ClosureAuditRepositoryPort => ({
  getAlertsByVisit: async (visitId) => {
    const rows = await db.all<{
      readonly id: string;
      readonly visita_id: string;
      readonly codigo: string;
      readonly gravedad: string;
      readonly texto: string;
      readonly gestionada_en: string | null;
      readonly resolucion: string | null;
    }>(
      `SELECT id, visita_id, codigo, gravedad, texto, gestionada_en, resolucion
       FROM mat_alerta WHERE visita_id = ?`,
      [visitId],
    );
    return rows.map(
      (r): AlertRowItem => ({
        id: r.id,
        visitaId: r.visita_id,
        codigo: r.codigo,
        gravedad: r.gravedad,
        texto: r.texto,
        gestionadaEn: r.gestionada_en,
        resolucion: r.resolucion,
      }),
    );
  },

  getReferralsByVisit: async (visitId) => {
    const rows = await db.all<{
      readonly id: string;
      readonly visita_id: string;
      readonly destino_txt: string;
      readonly urgencia: string;
      readonly motivo: string;
      readonly estado: string;
      readonly actualizado_en: string;
    }>(
      `SELECT id, visita_id, destino_txt, urgencia, motivo, estado, actualizado_en
       FROM mat_remision WHERE visita_id = ?`,
      [visitId],
    );
    return rows.map(
      (r): ReferralRowItem => ({
        id: r.id,
        visitaId: r.visita_id,
        destinoTxt: r.destino_txt,
        urgencia: r.urgencia,
        motivo: r.motivo,
        estado: r.estado,
        actualizadoEn: r.actualizado_en,
      }),
    );
  },

  resolveAlertAtomic: async (input) => {
    const nowMs = Date.now();
    await db.transaction(async () => {
      await db.run(
        `UPDATE mat_alerta SET gestionada_en = ?, resolucion = ? WHERE id = ?`,
        [input.resolvedAtIso, input.resolucion, input.alertId],
      );
      await db.run(
        `INSERT INTO outbox
          (id, entity, operation, payload, idempotency_key, status, attempts, created_at, next_attempt_at, sync_order)
         VALUES (?, 'mat_alerta', 'update', ?, ?, 'pending', 0, ?, ?, 4)`,
        [
          input.operationId,
          JSON.stringify({
            alertId: input.alertId,
            resolucion: input.resolucion,
            resolvedAtIso: input.resolvedAtIso,
          }),
          `alert-resolve:${input.alertId}:${input.resolvedAtIso}`,
          nowMs,
          nowMs,
        ],
      );
    });
  },

  closeVisitAtomic: async (input) => {
    const nowMs = Date.now();
    await db.transaction(async () => {
      await db.run(
        `UPDATE mat_visita SET fin_en = ?, paso_actual = 'P25', sync_status = 'PENDING' WHERE id = ?`,
        [input.closedAtIso, input.visitId],
      );
      await db.run(
        `INSERT INTO mat_auditoria (id, app, usuario_id, visita_id, ocurrido_en, accion, objeto_tipo, objeto_id, exito)
         VALUES (?, 'CPN', ?, ?, ?, 'CLOSE_VISIT', 'mat_visita', ?, 1)`,
        [input.auditId, input.userId, input.visitId, input.closedAtIso, input.visitId],
      );
      await db.run(
        `INSERT INTO outbox
          (id, entity, operation, payload, idempotency_key, status, attempts, created_at, next_attempt_at, sync_order)
         VALUES (?, 'mat_visita', 'update', ?, ?, 'pending', 0, ?, ?, 4)`,
        [
          input.operationId,
          JSON.stringify({ visitId: input.visitId, finEn: input.closedAtIso }),
          `visit-close:${input.visitId}`,
          nowMs,
          nowMs,
        ],
      );
    });
  },

  registerOutcomeAtomic: async (input) => {
    const nowMs = Date.now();
    await db.transaction(async () => {
      await db.run(
        `INSERT INTO mat_desenlace
          (id, episodio_id, codigo, estado_materno, peso_nacer_g, estado_neonatal, detalle, registrado_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.outcomeId,
          input.episodeId,
          input.codigo,
          input.estadoMaterno,
          input.pesoNacerG,
          input.estadoNeonatal,
          input.detalle,
          input.recordedAtIso,
        ],
      );
      await db.run(
        `UPDATE mat_episodio SET cerrado_en = ?, sync_status = 'PENDING' WHERE id = ?`,
        [input.recordedAtIso, input.episodeId],
      );
      await db.run(
        `UPDATE mat_gestacion
         SET cerrada_en = ?, sync_status = 'PENDING'
         WHERE id = (SELECT gestacion_id FROM mat_episodio WHERE id = ?)`,
        [input.recordedAtIso, input.episodeId],
      );
      await db.run(
        `INSERT INTO mat_auditoria (id, app, usuario_id, ocurrido_en, accion, objeto_tipo, objeto_id, exito)
         VALUES (?, 'CPN', ?, ?, 'REGISTER_OUTCOME', 'mat_desenlace', ?, 1)`,
        [input.auditId, input.userId, input.recordedAtIso, input.outcomeId],
      );
      await db.run(
        `INSERT INTO outbox
          (id, entity, operation, payload, idempotency_key, status, attempts, created_at, next_attempt_at, sync_order)
         VALUES (?, 'mat_desenlace', 'create', ?, ?, 'pending', 0, ?, ?, 5)`,
        [
          input.operationId,
          JSON.stringify({
            outcomeId: input.outcomeId,
            episodeId: input.episodeId,
            codigo: input.codigo,
            estadoMaterno: input.estadoMaterno,
            pesoNacerG: input.pesoNacerG,
            recordedAtIso: input.recordedAtIso,
          }),
          `outcome:${input.outcomeId}`,
          nowMs,
          nowMs,
        ],
      );
    });
  },

  listAuditEntries: async (limit) => {
    const rows = await db.all<{
      readonly id: string;
      readonly usuario_id: string | null;
      readonly visita_id: string | null;
      readonly ocurrido_en: string;
      readonly accion: string;
      readonly objeto_tipo: string;
      readonly objeto_id: string | null;
      readonly exito: number;
    }>(
      `SELECT id, usuario_id, visita_id, ocurrido_en, accion, objeto_tipo, objeto_id, exito
       FROM mat_auditoria ORDER BY ocurrido_en DESC LIMIT ?`,
      [limit],
    );
    return rows.map(
      (r): AuditEntryItem => ({
        id: r.id,
        usuarioId: r.usuario_id,
        visitaId: r.visita_id,
        ocurridoEn: r.ocurrido_en,
        accion: r.accion,
        objetoTipo: r.objeto_tipo,
        objetoId: r.objeto_id,
        exito: r.exito === 1,
      }),
    );
  },

  listSivigilaItems: async () => {
    const rows = await db.all<{
      readonly id: string;
      readonly visita_id: string;
      readonly condicion: string;
      readonly estado: 'PENDIENTE' | 'NOTIFICADA' | 'DESCARTADA';
      readonly nota: string | null;
      readonly creado_en: string;
    }>(
      `SELECT id, visita_id, condicion, estado, nota, creado_en
       FROM mat_cpn_sivigila ORDER BY creado_en DESC`,
    );
    return rows.map(
      (r): SivigilaItem => ({
        id: r.id,
        visitaId: r.visita_id,
        condicion: r.condicion,
        estado: r.estado,
        nota: r.nota,
        creadoEn: r.creado_en,
      }),
    );
  },

  updateSivigilaStatusAtomic: async (input) => {
    const nowMs = Date.now();
    await db.transaction(async () => {
      await db.run(
        `UPDATE mat_cpn_sivigila SET estado = ?, nota = ? WHERE id = ?`,
        [input.estado, input.nota, input.sivigilaId],
      );
      await db.run(
        `INSERT INTO mat_auditoria (id, app, usuario_id, ocurrido_en, accion, objeto_tipo, objeto_id, exito)
         VALUES (?, 'CPN', ?, ?, 'UPDATE_SIVIGILA', 'mat_cpn_sivigila', ?, 1)`,
        [input.auditId, input.userId, input.updatedAtIso, input.sivigilaId],
      );
      await db.run(
        `INSERT INTO outbox
          (id, entity, operation, payload, idempotency_key, status, attempts, created_at, next_attempt_at, sync_order)
         VALUES (?, 'mat_cpn_sivigila', 'update', ?, ?, 'pending', 0, ?, ?, 4)`,
        [
          input.operationId,
          JSON.stringify({
            sivigilaId: input.sivigilaId,
            estado: input.estado,
            nota: input.nota,
            updatedAtIso: input.updatedAtIso,
          }),
          `sivigila:${input.sivigilaId}:${input.estado}`,
          nowMs,
          nowMs,
        ],
      );
    });
  },

  appendAuditEntry: async (entry) => {
    await db.run(
      `INSERT INTO mat_auditoria
        (id, app, usuario_id, visita_id, ocurrido_en, accion, objeto_tipo, objeto_id, exito)
       VALUES (?, 'CPN', ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.usuarioId,
        entry.visitaId,
        entry.ocurridoEn,
        entry.accion,
        entry.objetoTipo,
        entry.objetoId,
        entry.exito ? 1 : 0,
      ],
    );
  },
});

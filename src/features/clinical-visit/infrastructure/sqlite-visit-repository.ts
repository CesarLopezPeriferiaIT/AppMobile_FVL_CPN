/**
 * SQLCipher repository for clinical prenatal visits, immutable clinical events,
 * alerts, referrals, SIVIGILA notifications, and atomic outbox queuing.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { SqlDatabase } from '../../offline/infrastructure/sql-database';
import type { SesionCPN } from '../../rules-engine/domain/engine/tipos';
import type {
  StoredVisitRecord,
  VisitRepositoryPort,
} from '../application/visit-orchestration-service';

type VisitJoinedRow = {
  readonly id: string;
  readonly episodio_id: string;
  readonly paciente_id: string;
  readonly codigo_corto: string;
  readonly nacimiento_fecha: string;
  readonly municipio_codigo: string | null;
  readonly paso_actual: string;
  readonly inicio_en: string;
  readonly fin_en: string | null;
  readonly parametro_version_fijada_id: string;
  readonly contenido_version_fijada_id: string;
  readonly estado_sesion_json: string;
};

const mapVisitRow = (row: VisitJoinedRow): StoredVisitRecord => ({
  id: row.id,
  episodeId: row.episodio_id,
  patientId: row.paciente_id,
  codigoCorto: row.codigo_corto,
  nacimientoFecha: row.nacimiento_fecha,
  municipioCodigo: row.municipio_codigo,
  pasoActual: row.paso_actual,
  inicioEn: row.inicio_en,
  finEn: row.fin_en,
  parametroVersionFijadaId: row.parametro_version_fijada_id,
  contenidoVersionFijadaId: row.contenido_version_fijada_id,
  sesion: JSON.parse(row.estado_sesion_json) as SesionCPN,
});

const VISIT_SELECT_SQL = `
  SELECT v.id, v.episodio_id, e.paciente_id, p.codigo_corto, p.nacimiento_fecha,
         p.municipio_codigo, v.paso_actual, v.inicio_en, v.fin_en,
         v.parametro_version_fijada_id, v.contenido_version_fijada_id, v.estado_sesion_json
  FROM mat_visita v
  INNER JOIN mat_episodio e ON e.id = v.episodio_id
  INNER JOIN mat_paciente p ON p.id = e.paciente_id
`;

export const createSqliteVisitRepository = (db: SqlDatabase): VisitRepositoryPort => ({
  findOpenVisitByEpisode: async (episodeId) => {
    const row = await db.first<VisitJoinedRow>(
      `${VISIT_SELECT_SQL} WHERE v.episodio_id = ? AND v.fin_en IS NULL ORDER BY v.inicio_en DESC LIMIT 1`,
      [episodeId],
    );
    return row ? mapVisitRow(row) : null;
  },

  findVisitById: async (visitId) => {
    const row = await db.first<VisitJoinedRow>(`${VISIT_SELECT_SQL} WHERE v.id = ? LIMIT 1`, [
      visitId,
    ]);
    return row ? mapVisitRow(row) : null;
  },

  getPatientSeedForEpisode: async (episodeId) => {
    const row = await db.first<{
      readonly paciente_id: string;
      readonly codigo_corto: string;
      readonly nacimiento_fecha: string;
      readonly municipio_codigo: string | null;
    }>(
      `SELECT e.paciente_id, p.codigo_corto, p.nacimiento_fecha, p.municipio_codigo
       FROM mat_episodio e
       INNER JOIN mat_paciente p ON p.id = e.paciente_id
       WHERE e.id = ? LIMIT 1`,
      [episodeId],
    );
    if (!row) {
      return null;
    }
    return {
      patientId: row.paciente_id,
      codigoCorto: row.codigo_corto,
      nacimientoFecha: row.nacimiento_fecha,
      municipioCodigo: row.municipio_codigo,
    };
  },

  createVisitAtomic: async (input) => {
    const nowMs = Date.now();
    await db.transaction(async () => {
      await db.run(
        `INSERT INTO mat_visita
          (id, episodio_id, app, usuario_id, inicio_en, paso_actual,
           parametro_version_fijada_id, contenido_version_fijada_id, estado_sesion_json, sync_status)
         VALUES (?, ?, 'CPN', ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [
          input.visitId,
          input.episodeId,
          input.userId,
          input.startedAtIso,
          input.sesion.pantallaActual,
          input.parametroVersionId,
          input.contenidoVersionId,
          JSON.stringify(input.sesion),
        ],
      );
      await db.run(
        `INSERT INTO outbox
          (id, entity, operation, payload, idempotency_key, status, attempts, created_at, next_attempt_at, sync_order)
         VALUES (?, 'mat_visita', 'create', ?, ?, 'pending', 0, ?, ?, 2)`,
        [
          input.operationId,
          JSON.stringify({
            visitId: input.visitId,
            episodeId: input.episodeId,
            startedAtIso: input.startedAtIso,
            parametroVersionId: input.parametroVersionId,
            contenidoVersionId: input.contenidoVersionId,
          }),
          `visit-create:${input.visitId}`,
          nowMs,
          nowMs,
        ],
      );
    });
  },

  saveStepTransitionAtomic: async (input) => {
    const nowMs = Date.now();
    await db.transaction(async () => {
      await db.run(
        `UPDATE mat_visita
         SET paso_actual = ?, estado_sesion_json = ?, sync_status = 'PENDING'
         WHERE id = ?`,
        [
          input.updatedSession.pantallaActual,
          JSON.stringify(input.updatedSession),
          input.visitId,
        ],
      );

      await db.run(
        `INSERT INTO mat_evento
          (id, visita_id, app, clase, pantalla, sucedido_en, usuario_id,
           parametro_version_id, contenido_version_id, datos_json, sync_status)
         VALUES (?, ?, 'CPN', ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [
          input.eventId,
          input.visitId,
          input.eventClass,
          input.screenId,
          input.occurredAtIso,
          input.userId,
          input.parametroVersionId,
          input.contenidoVersionId,
          JSON.stringify(input.stepData),
        ],
      );

      for (let i = 0; i < input.resultado.alertas.length; i += 1) {
        const alerta = input.resultado.alertas[i];
        const alertId = input.alertIds[i];
        if (!alerta || !alertId) {
          continue;
        }
        await db.run(
          `INSERT OR IGNORE INTO mat_alerta
            (id, evento_id, visita_id, codigo, gravedad, texto)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [alertId, input.eventId, input.visitId, alerta.codigo, alerta.severidad, alerta.texto],
        );
      }

      for (let i = 0; i < input.resultado.remisiones.length; i += 1) {
        const rem = input.resultado.remisiones[i];
        const remId = input.referralIds[i];
        if (!rem || !remId) {
          continue;
        }
        await db.run(
          `INSERT INTO mat_remision
            (id, visita_id, destino_txt, urgencia, motivo, estado, actualizado_en)
           VALUES (?, ?, ?, ?, ?, 'INDICADA', ?)`,
          [remId, input.visitId, rem.destino, rem.urgencia, rem.motivo, input.occurredAtIso],
        );
      }

      for (let i = 0; i < input.resultado.notificaciones.length; i += 1) {
        const notif = input.resultado.notificaciones[i];
        const notifId = input.sivigilaIds[i];
        if (!notif || !notifId) {
          continue;
        }
        await db.run(
          `INSERT INTO mat_cpn_sivigila
            (id, visita_id, condicion, estado, nota, creado_en)
           VALUES (?, ?, ?, 'PENDIENTE', ?, ?)`,
          [notifId, input.visitId, notif.evento, notif.sistema, input.occurredAtIso],
        );
      }

      await db.run(
        `INSERT INTO outbox
          (id, entity, operation, payload, idempotency_key, status, attempts, created_at, next_attempt_at, sync_order)
         VALUES (?, 'mat_evento', 'create', ?, ?, 'pending', 0, ?, ?, 3)`,
        [
          input.operationId,
          JSON.stringify({
            eventId: input.eventId,
            visitId: input.visitId,
            screenId: input.screenId,
            eventClass: input.eventClass,
            occurredAtIso: input.occurredAtIso,
            stepData: input.stepData,
            // Valores calculados por el motor (EG, FPP, IMC, riesgo) y versiones con que se calcularon.
            derivadas: input.resultado.variablesDerivadas ?? null,
            parametroVersionId: input.parametroVersionId,
            contenidoVersionId: input.contenidoVersionId,
            // El servidor crea estas filas con los mismos ids para poder gestionarlas después.
            alertas: input.resultado.alertas.flatMap((alerta, i) => {
              const id = input.alertIds[i];
              return id ? [{ id, codigo: alerta.codigo, gravedad: alerta.severidad }] : [];
            }),
            notificaciones: input.resultado.notificaciones.flatMap((notif, i) => {
              const id = input.sivigilaIds[i];
              return id ? [{ id, condicion: notif.evento, nota: notif.sistema }] : [];
            }),
          }),
          `event:${input.eventId}`,
          nowMs,
          nowMs,
        ],
      );
    });
  },
});

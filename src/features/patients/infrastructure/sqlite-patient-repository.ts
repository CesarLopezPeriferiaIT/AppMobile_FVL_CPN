/**
 * SQLite implementation of PatientRepositoryPort persisting patient, pregnancy,
 * CPN episode, and outbox entry in a single exclusive SQLCipher transaction.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { CpnModule } from '../../authentication/domain/rbac-policy';
import type { SqlDatabase } from '../../offline/infrastructure/sql-database';
import type {
  PatientRepositoryPort,
  PatientSummary,
  VisitTimelineItem,
} from '../application/patient-service';

type PatientRow = {
  readonly id: string;
  readonly codigo_corto: string;
  readonly nacimiento_fecha: string;
  readonly municipio_codigo: string | null;
  readonly creado_en: string;
  readonly sync_status: string;
  readonly active_episode_id: string | null;
  readonly active_pregnancy_id: string | null;
  readonly visits_count: number;
};

type VisitRow = {
  readonly id: string;
  readonly inicio_en: string;
  readonly fin_en: string | null;
  readonly paso_actual: string;
  readonly sync_status: string;
};

type EventRow = {
  readonly id: string;
  readonly clase: string;
  readonly pantalla: string;
  readonly sucedido_en: string;
  readonly datos_json: string;
};

const toSummary = (row: PatientRow): PatientSummary => ({
  patient: {
    id: row.id,
    codigoCorto: row.codigo_corto,
    nacimientoFecha: row.nacimiento_fecha,
    municipioCodigo: row.municipio_codigo,
    creadoEn: row.creado_en,
    syncStatus: row.sync_status,
  },
  activeEpisodeId: row.active_episode_id,
  activePregnancyId: row.active_pregnancy_id,
  visitsCount: row.visits_count ?? 0,
});

const moduleForScreen = (screenId: string): CpnModule => {
  if (screenId === 'P08') return 'TAMIZAJE_VIH';
  if (screenId === 'P10' || screenId === 'P09') return 'ENDOCRINO_ESPECIAL';
  if (screenId === 'P14' || screenId === 'P15') return 'INFEC_DIRIGIDA';
  if (screenId === 'P19') return 'ECOGRAFIAS';
  if (screenId === 'P17' || screenId === 'P18' || screenId === 'P20') return 'HTA_PREVENCION';
  if (screenId === 'P21' || screenId === 'P22' || screenId === 'P24' || screenId === 'P25') {
    return 'BIENESTAR_PARTO_CIERRE';
  }
  return 'INGRESO_RIESGO';
};

const BASE_SUMMARY_SELECT = `
  SELECT
    p.id,
    p.codigo_corto,
    p.nacimiento_fecha,
    p.municipio_codigo,
    p.creado_en,
    p.sync_status,
    e.id AS active_episode_id,
    g.id AS active_pregnancy_id,
    (SELECT COUNT(1) FROM mat_visita v WHERE v.episodio_id = e.id) AS visits_count
  FROM mat_paciente p
  LEFT JOIN mat_gestacion g ON g.paciente_id = p.id AND g.cerrada_en IS NULL
  LEFT JOIN mat_episodio e ON e.gestacion_id = g.id AND e.app = 'CPN' AND e.cerrado_en IS NULL
`;

export const createSqlitePatientRepository = (db: SqlDatabase): PatientRepositoryPort => ({
  createPatientBundleAtomic: async ({ patient, pregnancyId, episodeId, userId, operationId }) => {
    const nowMs = Date.now();
    const payload = JSON.stringify({
      patient,
      pregnancyId,
      episodeId,
      userId,
    });
    await db.transaction(async () => {
      await db.run(
        `INSERT INTO mat_paciente
         (id, codigo_corto, nacimiento_fecha, municipio_codigo, creado_en, sync_status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          patient.id,
          patient.codigoCorto,
          patient.nacimientoFecha,
          patient.municipioCodigo,
          patient.creadoEn,
          patient.syncStatus,
        ],
      );
      await db.run(
        `INSERT INTO mat_gestacion (id, paciente_id, abierta_en, sync_status)
         VALUES (?, ?, ?, 'PENDING')`,
        [pregnancyId, patient.id, patient.creadoEn],
      );
      await db.run(
        `INSERT INTO mat_episodio (id, app, paciente_id, gestacion_id, usuario_id, abierto_en, sync_status)
         VALUES (?, 'CPN', ?, ?, ?, ?, 'PENDING')`,
        [episodeId, patient.id, pregnancyId, userId, patient.creadoEn],
      );
      await db.run(
        `INSERT INTO outbox
         (id, entity, operation, payload, idempotency_key, status, attempts, created_at, next_attempt_at, sync_order)
         VALUES (?, 'PACIENTE', 'create', ?, ?, 'pending', 0, ?, ?, 1)`,
        [operationId, payload, operationId, nowMs, nowMs],
      );
    });
  },

  findPotentialDuplicates: async (birthDate, municipalityCode) => {
    const rows = municipalityCode
      ? await db.all<PatientRow>(
          `${BASE_SUMMARY_SELECT}
           WHERE p.nacimiento_fecha = ? AND p.municipio_codigo = ?
           ORDER BY p.creado_en DESC LIMIT 10`,
          [birthDate, municipalityCode],
        )
      : await db.all<PatientRow>(
          `${BASE_SUMMARY_SELECT}
           WHERE p.nacimiento_fecha = ?
           ORDER BY p.creado_en DESC LIMIT 10`,
          [birthDate],
        );
    return rows.map(toSummary);
  },

  searchPatients: async (query) => {
    const like = `%${query.toUpperCase()}%`;
    const rows = query
      ? await db.all<PatientRow>(
          `${BASE_SUMMARY_SELECT}
           WHERE UPPER(p.codigo_corto) LIKE ?
              OR UPPER(p.id) LIKE ?
              OR p.nacimiento_fecha LIKE ?
              OR COALESCE(p.municipio_codigo, '') LIKE ?
           ORDER BY p.creado_en DESC LIMIT 50`,
          [like, like, `%${query}%`, `%${query}%`],
        )
      : await db.all<PatientRow>(`${BASE_SUMMARY_SELECT} ORDER BY p.creado_en DESC LIMIT 50`);
    return rows.map(toSummary);
  },

  getPatientHistoryRaw: async (patientId) => {
    const patientRow = await db.first<PatientRow>(`${BASE_SUMMARY_SELECT} WHERE p.id = ? LIMIT 1`, [
      patientId,
    ]);
    if (!patientRow) {
      return null;
    }
    const summary = toSummary(patientRow);
    const visits = summary.activeEpisodeId
      ? await db.all<VisitRow>(
          `SELECT id, inicio_en, fin_en, paso_actual, sync_status
           FROM mat_visita
           WHERE episodio_id = ?
           ORDER BY inicio_en DESC`,
          [summary.activeEpisodeId],
        )
      : [];

    const timeline: VisitTimelineItem[] = [];
    for (const visit of visits) {
      const events = await db.all<EventRow>(
        `SELECT id, clase, pantalla, sucedido_en, datos_json
         FROM mat_evento
         WHERE visita_id = ?
         ORDER BY sucedido_en ASC`,
        [visit.id],
      );
      timeline.push({
        visitId: visit.id,
        startedAt: visit.inicio_en,
        finishedAt: visit.fin_en,
        currentStep: visit.paso_actual,
        syncStatus: visit.sync_status,
        events: events.map((ev) => ({
          eventId: ev.id,
          module: moduleForScreen(ev.pantalla),
          screenId: ev.pantalla,
          occurredAt: ev.sucedido_en,
          summary: `${ev.pantalla} · ${ev.clase}`,
          masked: false,
        })),
      });
    }
    return { summary, timeline };
  },

  logSensitiveAccess: async ({ auditId, userId, patientId, occurredAtIso }) => {
    await db.run(
      `INSERT INTO mat_auditoria
       (id, app, usuario_id, ocurrido_en, accion, objeto_tipo, objeto_id, exito)
       VALUES (?, 'CPN', ?, ?, 'READ_SENSITIVE', 'PACIENTE', ?, 1)`,
      [auditId, userId, occurredAtIso, patientId],
    );
  },
});

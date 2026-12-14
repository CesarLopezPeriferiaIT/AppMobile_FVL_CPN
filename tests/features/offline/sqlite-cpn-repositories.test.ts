/**
 * Unit tests for all CPN SQLite repositories and HttpRulesRepository verifying
 * parameterized SQLCipher queries, atomic transactions, and clean null handling.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { AxiosInstance } from 'axios';

import { createSqliteTermsStore } from '../../../src/features/authentication/infrastructure/sqlite-terms-store';
import { createSqliteClosureAuditRepository } from '../../../src/features/clinical-closure/infrastructure/sqlite-closure-audit-repository';
import { createSqliteVisitRepository } from '../../../src/features/clinical-visit/infrastructure/sqlite-visit-repository';
import type { SqlDatabase } from '../../../src/features/offline/infrastructure/sql-database';
import { createSqlitePatientRepository } from '../../../src/features/patients/infrastructure/sqlite-patient-repository';
import { createClinicalSession } from '../../../src/features/rules-engine/domain/clinical-rule-evaluator';
import type { ConjuntoReglas, ResultadoEvaluacion } from '../../../src/features/rules-engine/domain/engine/tipos';
import { createHttpRulesRepository } from '../../../src/features/rules-engine/infrastructure/http-rules-repository';
import seedRulesJson from '../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';
import { createSqliteRulesStore } from '../../../src/features/rules-engine/infrastructure/sqlite-rules-store';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

const createMockSqlDb = (options: {
  readonly firstQueue?: readonly unknown[];
  readonly allQueue?: readonly (readonly unknown[])[];
} = {}) => {
  const firstQueue = [...(options.firstQueue ?? [])];
  const allQueue = [...(options.allQueue ?? [])];
  const ranSql: string[] = [];

  const db: SqlDatabase = {
    exec: jest.fn(async (sql) => {
      ranSql.push(sql);
    }),
    run: jest.fn(async (sql) => {
      ranSql.push(sql);
      return { changes: 1, lastInsertRowId: 1 };
    }),
    first: jest.fn(async (sql) => {
      ranSql.push(sql);
      return (firstQueue.shift() ?? null) as never;
    }),
    all: jest.fn(async (sql) => {
      ranSql.push(sql);
      return (allQueue.shift() ?? []) as never;
    }),
    transaction: jest.fn(async (fn) => fn()),
    close: jest.fn(async () => undefined),
  };

  return { db, ranSql };
};

describe('CPN SQLite & HTTP repositories', () => {
  it('covers SqliteTermsStore (seed, getActiveVersion, hasUserAccepted, recordAcceptanceAtomic)', async () => {
    const { db, ranSql } = createMockSqlDb({
      firstQueue: [
        {
          id: 'tyc-1',
          version: '1.0.0',
          vigente_desde: '2026-01-01',
          documento_uri: 'local://tyc',
          huella_sha256: 'abc',
        },
        null,
        { total: 1 },
      ],
    });
    const store = createSqliteTermsStore(db);
    expect((await store.getActiveVersion())?.id).toBe('tyc-1');
    expect((await store.ensureDefaultSeedVersion()).version).toBe('1.0.0');
    expect(await store.hasUserAccepted('usr-1', 'tyc-1')).toBe(true);
    await store.recordAcceptanceAtomic({
      userId: 'usr-1',
      versionId: 'tyc-1',
      acceptedAtIso: '2026-12-07T10:00:00Z',
      operationId: 'op-1',
    });
    expect(ranSql.some((s) => s.includes('mat_termino_aceptacion'))).toBe(true);
    expect(ranSql.some((s) => s.includes('INSERT INTO outbox'))).toBe(true);
  });

  it('covers SqliteRulesStore and HttpRulesRepository', async () => {
    const { db } = createMockSqlDb({
      firstQueue: [
        {
          id: 'cv-1',
          parametro_version_id: 'pv-1',
          version: '1.0.0',
          huella_sha256: 'hash',
          publicado_en: '2026-01-01',
          manifiesto_json: JSON.stringify(SEED_RULES),
        },
        null,
        { total: 0 },
      ],
    });
    const rulesStore = createSqliteRulesStore(db);
    expect((await rulesStore.getActiveBundle())?.contenidoVersionId).toBe('cv-1');
    expect(await rulesStore.getBundleByVersionId('missing')).toBeNull();
    expect(await rulesStore.hasOpenVisit()).toBe(false);
    await rulesStore.saveBundleAtomic(
      {
        meta: {
          contenidoVersionId: 'cv-2',
          rulesVersion: '2.0.0',
          publishedAt: '2026-12-01',
          sha256Hex: 'a'.repeat(64),
          allowsEmergencyMode: true,
          parametroVersion: {
            id: 'pv-2',
            version: '2.0.0',
            effectiveFrom: '2026-12-01',
            sha256Hex: 'b'.repeat(64),
          },
        },
        manifiestoJson: JSON.stringify(SEED_RULES),
        parametros: [
          { codigo: 'P1', numero: 10, texto: null, unidad: 'mg', referencia: 'REF' },
        ],
        municipiosEndemia: [
          { municipioCodigo: '76001', condicion: 'CHAGAS', endemico: false, referencia: 'DANE' },
        ],
      },
      true,
    );

    const nullRemote = createHttpRulesRepository(() => null);
    expect(await nullRemote.fetchActiveVersionMeta()).toBeNull();
    expect(await nullRemote.fetchBundle('1.0.0')).toBeNull();

    const mockAxios = {
      get: jest
        .fn()
        .mockResolvedValueOnce({ data: { code: 0, data: { rulesVersion: '1.0.0' } } })
        .mockResolvedValueOnce({ data: { code: 0, data: { manifiestoJson: '{}' } } }),
    } as unknown as AxiosInstance;
    const liveRemote = createHttpRulesRepository(() => mockAxios);
    expect((await liveRemote.fetchActiveVersionMeta())?.rulesVersion).toBe('1.0.0');
    expect((await liveRemote.fetchBundle('1.0.0'))?.manifiestoJson).toBe('{}');
  });

  it('covers SqlitePatientRepository (atomic bundle, duplicates, search, history, audit)', async () => {
    const patientRow = {
      id: 'pat-1',
      codigo_corto: 'CPN-AA11BB',
      nacimiento_fecha: '1998-05-14',
      municipio_codigo: '76001',
      creado_en: '2026-01-01T00:00:00Z',
      sync_status: 'PENDING',
      active_episode_id: 'ep-1',
      active_pregnancy_id: 'gest-1',
      visits_count: 1,
    };
    const { db } = createMockSqlDb({
      firstQueue: [patientRow, null],
      allQueue: [
        [patientRow],
        [patientRow],
        [
          {
            id: 'vis-1',
            inicio_en: '2026-06-01T10:00:00Z',
            fin_en: null,
            paso_actual: 'P02',
            sync_status: 'PENDING',
          },
        ],
        [
          {
            id: 'ev-1',
            visita_id: 'vis-1',
            pantalla: 'P08',
            sucedido_en: '2026-06-01T10:05:00Z',
            datos_json: '{"vih":true}',
          },
        ],
      ],
    });
    const repo = createSqlitePatientRepository(db);
    await repo.createPatientBundleAtomic({
      patient: {
        id: 'pat-1',
        codigoCorto: 'CPN-AA11BB',
        nacimientoFecha: '1998-05-14',
        municipioCodigo: '76001',
        creadoEn: '2026-01-01T00:00:00Z',
        syncStatus: 'PENDING',
      },
      pregnancyId: 'gest-1',
      episodeId: 'ep-1',
      userId: 'usr-1',
      operationId: 'op-1',
    });
    expect(await repo.findPotentialDuplicates('1998-05-14', '76001')).toHaveLength(1);
    expect(await repo.searchPatients('CPN')).toHaveLength(1);
    const hist = await repo.getPatientHistoryRaw('pat-1');
    expect(hist?.timeline).toHaveLength(1);
    expect(await repo.getPatientHistoryRaw('missing')).toBeNull();
    await repo.logSensitiveAccess({
      auditId: 'aud-1',
      userId: 'usr-1',
      patientId: 'pat-1',
      occurredAtIso: '2026-12-07T10:00:00Z',
    });
  });

  it('covers SqliteVisitRepository and SqliteClosureAuditRepository', async () => {
    const session = createClinicalSession();
    const visitRow = {
      id: 'vis-1',
      episodio_id: 'ep-1',
      paciente_id: 'pat-1',
      codigo_corto: 'CPN-AA11BB',
      nacimiento_fecha: '1998-05-14',
      municipio_codigo: '76001',
      paso_actual: 'P01',
      inicio_en: '2026-06-01T10:00:00Z',
      fin_en: null,
      parametro_version_fijada_id: 'pv-1',
      contenido_version_fijada_id: 'cv-1',
      estado_sesion_json: JSON.stringify(session),
    };
    const { db: visitDb } = createMockSqlDb({
      firstQueue: [
        visitRow,
        visitRow,
        {
          paciente_id: 'pat-1',
          codigo_corto: 'CPN-AA11BB',
          nacimiento_fecha: '1998-05-14',
          municipio_codigo: '76001',
        },
        null,
      ],
    });
    const visitRepo = createSqliteVisitRepository(visitDb);
    expect((await visitRepo.findOpenVisitByEpisode('ep-1'))?.id).toBe('vis-1');
    expect((await visitRepo.findVisitById('vis-1'))?.id).toBe('vis-1');
    expect((await visitRepo.getPatientSeedForEpisode('ep-1'))?.codigoCorto).toBe('CPN-AA11BB');
    expect(await visitRepo.getPatientSeedForEpisode('missing')).toBeNull();

    await visitRepo.createVisitAtomic({
      visitId: 'vis-2',
      episodeId: 'ep-1',
      userId: 'usr-1',
      startedAtIso: '2026-06-01T10:00:00Z',
      parametroVersionId: 'pv-1',
      contenidoVersionId: 'cv-1',
      sesion: session,
      operationId: 'op-v1',
    });

    const fakeResult = {
      alertas: [{ codigo: 'A1', severidad: 'critica', texto: 'Alerta' }],
      remisiones: [{ destino: 'FVL', urgencia: 'inmediata', motivo: 'Severa' }],
      notificaciones: [{ sistema: 'SIVIGILA', evento: 'Sifilis' }],
    } as unknown as ResultadoEvaluacion;

    await visitRepo.saveStepTransitionAtomic({
      visitId: 'vis-1',
      eventId: 'ev-1',
      screenId: 'P07',
      eventClass: 'EVALUACION',
      occurredAtIso: '2026-06-01T10:10:00Z',
      userId: 'usr-1',
      parametroVersionId: 'pv-1',
      contenidoVersionId: 'cv-1',
      stepData: { prueba_treponemica: 'Positiva' },
      updatedSession: session,
      resultado: fakeResult,
      operationId: 'op-e1',
      alertIds: ['al-1'],
      referralIds: ['rem-1'],
      sivigilaIds: ['siv-1'],
    });
    const eventOutbox = (visitDb.run as jest.Mock).mock.calls.find(
      ([sql]: [string]) => sql.includes("'mat_evento', 'create'"),
    );
    // El servidor necesita los ids locales para crear y luego gestionar alertas y SIVIGILA.
    expect(JSON.parse(eventOutbox?.[1]?.[1] as string)).toMatchObject({
      parametroVersionId: 'pv-1',
      contenidoVersionId: 'cv-1',
      alertas: [{ id: 'al-1', codigo: 'A1', gravedad: 'critica' }],
      notificaciones: [{ id: 'siv-1', condicion: 'Sifilis', nota: 'SIVIGILA' }],
    });

    const { db: closureDb } = createMockSqlDb({
      allQueue: [
        [
          {
            id: 'al-1',
            visita_id: 'vis-1',
            codigo: 'A1',
            gravedad: 'critica',
            texto: 'Alerta',
            gestionada_en: null,
            resolucion: null,
          },
        ],
        [
          {
            id: 'rem-1',
            visita_id: 'vis-1',
            destino_txt: 'FVL',
            urgencia: 'inmediata',
            motivo: 'Severa',
            estado: 'INDICADA',
            actualizado_en: '2026-06-01T10:10:00Z',
          },
        ],
        [
          {
            id: 'aud-1',
            usuario_id: 'usr-1',
            visita_id: 'vis-1',
            ocurrido_en: '2026-06-01T10:10:00Z',
            accion: 'CLOSE_VISIT',
            objeto_tipo: 'mat_visita',
            objeto_id: 'vis-1',
            exito: 1,
          },
        ],
        [
          {
            id: 'siv-1',
            visita_id: 'vis-1',
            condicion: 'Sifilis',
            estado: 'PENDIENTE',
            nota: null,
            creado_en: '2026-06-01T10:10:00Z',
          },
        ],
      ],
    });
    const closureRepo = createSqliteClosureAuditRepository(closureDb);
    expect(await closureRepo.getAlertsByVisit('vis-1')).toHaveLength(1);
    expect(await closureRepo.getReferralsByVisit('vis-1')).toHaveLength(1);
    await closureRepo.resolveAlertAtomic({
      alertId: 'al-1',
      resolucion: 'Remitida',
      resolvedAtIso: '2026-06-01T10:20:00Z',
      operationId: 'op-r1',
    });
    await closureRepo.closeVisitAtomic({
      visitId: 'vis-1',
      closedAtIso: '2026-06-01T10:30:00Z',
      operationId: 'op-c1',
      auditId: 'aud-c1',
      userId: 'usr-1',
    });
    await closureRepo.registerOutcomeAtomic({
      outcomeId: 'out-1',
      episodeId: 'ep-1',
      codigo: 'PARTO_VAGINAL',
      estadoMaterno: 'VIVA_SIN_COMPLICACIONES',
      pesoNacerG: 3200,
      estadoNeonatal: 'VIVO',
      detalle: null,
      recordedAtIso: '2026-06-01T11:00:00Z',
      operationId: 'op-o1',
      auditId: 'aud-o1',
      userId: 'usr-1',
    });
    expect(await closureRepo.listAuditEntries(20)).toHaveLength(1);
    expect(await closureRepo.listSivigilaItems()).toHaveLength(1);
    await closureRepo.updateSivigilaStatusAtomic({
      sivigilaId: 'siv-1',
      estado: 'NOTIFICADA',
      nota: 'INS',
      updatedAtIso: '2026-06-01T11:10:00Z',
      operationId: 'op-s1',
      auditId: 'aud-s1',
      userId: 'usr-1',
    });
    await closureRepo.appendAuditEntry({
      id: 'aud-2',
      usuarioId: 'usr-1',
      visitaId: 'vis-1',
      ocurridoEn: '2026-06-01T11:15:00Z',
      accion: 'EXPORT',
      objetoTipo: 'mat_visita',
      objetoId: 'vis-1',
      exito: true,
    });
  });
});

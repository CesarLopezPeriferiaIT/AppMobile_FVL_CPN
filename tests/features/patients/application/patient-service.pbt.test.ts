/**
 * Property-based and behavioral tests for PatientService: atomic registration,
 * duplicate detection, emergency isolation, and RBAC-masked longitudinal history.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';

import {
  createPatientService,
  type PatientRecord,
  type PatientRepositoryPort,
  type PatientSummary,
  type VisitTimelineItem,
} from '../../../../src/features/patients/application/patient-service';

const createInMemoryPatientRepo = () => {
  const patients = new Map<string, PatientRecord>();
  const bundles: string[] = [];
  const audits: { readonly userId: string; readonly patientId: string }[] = [];
  const timelines = new Map<string, readonly VisitTimelineItem[]>();

  const repository: PatientRepositoryPort = {
    createPatientBundleAtomic: async ({ patient, operationId }) => {
      patients.set(patient.id, patient);
      bundles.push(operationId);
    },
    findPotentialDuplicates: async (birthDate, municipalityCode) =>
      [...patients.values()]
        .filter(
          (p) =>
            p.nacimientoFecha === birthDate &&
            (municipalityCode === null || p.municipioCodigo === municipalityCode),
        )
        .map((patient): PatientSummary => ({
          patient,
          activeEpisodeId: 'ep-1',
          activePregnancyId: 'gest-1',
          visitsCount: 0,
        })),
    searchPatients: async (query) => {
      const normalized = query.toUpperCase();
      return [...patients.values()]
        .filter(
          (p) =>
            !normalized ||
            p.codigoCorto.includes(normalized) ||
            p.nacimientoFecha.includes(query) ||
            (p.municipioCodigo ?? '').includes(query),
        )
        .map((patient): PatientSummary => ({
          patient,
          activeEpisodeId: 'ep-1',
          activePregnancyId: 'gest-1',
          visitsCount: (timelines.get(patient.id) ?? []).length,
        }));
    },
    getPatientHistoryRaw: async (patientId) => {
      const patient = patients.get(patientId);
      if (!patient) {
        return null;
      }
      return {
        summary: {
          patient,
          activeEpisodeId: 'ep-1',
          activePregnancyId: 'gest-1',
          visitsCount: (timelines.get(patientId) ?? []).length,
        },
        timeline: timelines.get(patientId) ?? [],
      };
    },
    logSensitiveAccess: async ({ userId, patientId }) => {
      audits.push({ userId, patientId });
    },
  };

  return { repository, patients, bundles, audits, timelines };
};

describe('PatientService', () => {
  it('registers pseudonymized patients atomically and blocks registration in Emergency Mode', async () => {
    let counter = 0;
    const { repository, bundles } = createInMemoryPatientRepo();
    const service = createPatientService({
      repository,
      generateUuid: () => `a1b2c3d4-0000-4000-8000-00000000000${++counter}`,
      nowIso: () => '2026-06-15T12:00:00Z',
    });

    const forbidden = await service.registerPatientOffline({
      birthDate: '1995-03-10',
      municipalityCode: '76001',
      userId: 'usr-1',
      roleCode: 1,
      emergencyMode: true,
    });
    expect(forbidden).toEqual({ ok: false, code: 'FORBIDDEN' });
    expect(bundles).toHaveLength(0);

    const outOfRange = await service.registerPatientOffline({
      birthDate: '1965-03-10',
      municipalityCode: '76001',
      userId: 'usr-1',
      roleCode: 1,
    });
    expect(outOfRange.ok).toBe(false);
    if (!outOfRange.ok) {
      expect(outOfRange.code).toBe('AGE_CONFIRMATION_REQUIRED');
    }

    const ok = await service.registerPatientOffline({
      birthDate: '1995-03-10',
      municipalityCode: '76001',
      userId: 'usr-1',
      roleCode: 1,
    });
    expect(ok.ok).toBe(true);
    expect(bundles).toHaveLength(1);

    const duplicates = await service.findPotentialDuplicates('1995-03-10', '76001');
    expect(duplicates).toHaveLength(1);
  });

  it('masks sensitive HIV/IVE events for auxiliary roles and audits access for physicians', async () => {
    const { repository, patients, timelines, audits } = createInMemoryPatientRepo();
    patients.set('pat-1', {
      id: 'pat-1',
      codigoCorto: 'CPN-AA11BB',
      nacimientoFecha: '1998-04-20',
      municipioCodigo: '76001',
      creadoEn: '2026-01-01T00:00:00Z',
      syncStatus: 'PENDING',
    });
    timelines.set('pat-1', [
      {
        visitId: 'vis-1',
        startedAt: '2026-05-01T09:00:00Z',
        finishedAt: '2026-05-01T09:30:00Z',
        currentStep: 'P25',
        syncStatus: 'PENDING',
        events: [
          {
            eventId: 'ev-1',
            module: 'TAMIZAJE_VIH',
            screenId: 'P10',
            occurredAt: '2026-05-01T09:10:00Z',
            summary: 'Prueba rapida VIH reactiva',
            masked: false,
          },
          {
            eventId: 'ev-2',
            module: 'INGRESO_RIESGO',
            screenId: 'P02',
            occurredAt: '2026-05-01T09:05:00Z',
            summary: 'Edad gestacional 18 semanas',
            masked: false,
          },
        ],
      },
    ]);

    const service = createPatientService({
      repository,
      generateUuid: () => 'audit-1',
      nowIso: () => '2026-06-15T12:00:00Z',
    });

    // Auxiliar (rol 3) ve el evento de VIH enmascarado y no dispara auditoría de lectura sensible.
    const auxView = await service.getLongitudinalHistory({
      patientId: 'pat-1',
      userId: 'usr-aux',
      roleCode: 3,
    });
    expect(auxView?.maskedSensitiveCount).toBe(1);
    expect(auxView?.timeline[0]?.events[0]?.masked).toBe(true);
    expect(auxView?.timeline[0]?.events[0]?.summary).not.toContain('VIH');
    expect(audits).toHaveLength(0);

    // Médico (rol 1) accede al detalle sensible y queda registro de auditoría.
    const mdView = await service.getLongitudinalHistory({
      patientId: 'pat-1',
      userId: 'usr-md',
      roleCode: 1,
    });
    expect(mdView?.maskedSensitiveCount).toBe(0);
    expect(mdView?.timeline[0]?.events[0]?.masked).toBe(false);
    expect(audits).toEqual([{ userId: 'usr-md', patientId: 'pat-1' }]);
  });

  it('always returns empty search results and null history in Emergency Mode (PBT)', async () => {
    const { repository } = createInMemoryPatientRepo();
    const service = createPatientService({
      repository,
      generateUuid: () => 'uuid-1',
      nowIso: () => '2026-06-15T12:00:00Z',
    });

    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(1, 2, 3, 4, 5),
        fc.string({ maxLength: 16 }),
        async (roleCode, query) => {
          const search = await service.searchLocalPatients(query, roleCode, {
            emergencyMode: true,
          });
          const history = await service.getLongitudinalHistory({
            patientId: 'pat-1',
            userId: 'usr-1',
            roleCode,
            emergencyMode: true,
          });
          expect(search).toEqual([]);
          expect(history).toBeNull();
        },
      ),
    );
  });
});

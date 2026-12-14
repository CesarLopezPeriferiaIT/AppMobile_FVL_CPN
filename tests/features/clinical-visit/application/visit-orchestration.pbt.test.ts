/**
 * Behavioral and property-based tests for ClinicalVisitOrchestrationService:
 * Version Pinning, non-blocking out-of-range confirmation, fail-closed RBAC on
 * sensitive screens (P08), atomic step persistence, and cascading rewind.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';

import {
  createVisitOrchestrationService,
  type ActiveRulesBundle,
  type PinnedRulesProviderPort,
  type StoredVisitRecord,
  type VisitRepositoryPort,
} from '../../../../src/features/clinical-visit/application/visit-orchestration-service';
import type { ConjuntoReglas } from '../../../../src/features/rules-engine/domain/engine/tipos';
import seedRulesJson from '../../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

const createMemoryVisitHarness = () => {
  const visits = new Map<string, StoredVisitRecord>();
  const savedEvents: {
    readonly visitId: string;
    readonly screenId: string;
    readonly eventClass: string;
  }[] = [];
  let activeContentVersionId = 'rules-v1.0.0';

  const repository: VisitRepositoryPort = {
    findOpenVisitByEpisode: async (episodeId) =>
      [...visits.values()].find((v) => v.episodeId === episodeId && v.finEn === null) ?? null,
    findVisitById: async (visitId) => visits.get(visitId) ?? null,
    getPatientSeedForEpisode: async (episodeId) =>
      episodeId === 'ep-1'
        ? {
            patientId: 'pat-1',
            codigoCorto: 'CPN-AA11BB',
            nacimientoFecha: '1998-05-15',
            municipioCodigo: '76001',
          }
        : null,
    createVisitAtomic: async (input) => {
      visits.set(input.visitId, {
        id: input.visitId,
        episodeId: input.episodeId,
        patientId: 'pat-1',
        codigoCorto: 'CPN-AA11BB',
        nacimientoFecha: '1998-05-15',
        municipioCodigo: '76001',
        pasoActual: input.sesion.pantallaActual,
        inicioEn: input.startedAtIso,
        finEn: null,
        parametroVersionFijadaId: input.parametroVersionId,
        contenidoVersionFijadaId: input.contenidoVersionId,
        sesion: input.sesion,
      });
    },
    saveStepTransitionAtomic: async (input) => {
      const current = visits.get(input.visitId);
      if (current) {
        visits.set(input.visitId, {
          ...current,
          pasoActual: input.updatedSession.pantallaActual,
          sesion: input.updatedSession,
        });
      }
      savedEvents.push({
        visitId: input.visitId,
        screenId: input.screenId,
        eventClass: input.eventClass,
      });
    },
  };

  const pinnedLookups: string[] = [];
  const rulesProvider: PinnedRulesProviderPort = {
    getActiveRulesBundle: async (): Promise<ActiveRulesBundle> => ({
      parametroVersionId: 'param-v1',
      contenidoVersionId: activeContentVersionId,
      reglas: SEED_RULES,
    }),
    getPinnedRulesBundle: async (contenidoVersionId: string): Promise<ActiveRulesBundle> => {
      pinnedLookups.push(contenidoVersionId);
      return {
        parametroVersionId: 'param-v1',
        contenidoVersionId,
        reglas: SEED_RULES,
      };
    },
  };

  let idCounter = 0;
  const service = createVisitOrchestrationService({
    repository,
    rulesProvider,
    generateUuid: () => `uuid-${++idCounter}`,
    nowIso: () => '2026-06-15T10:00:00Z',
  });

  return {
    service,
    visits,
    savedEvents,
    pinnedLookups,
    setActiveContentVersionId: (next: string) => {
      activeContentVersionId = next;
    },
  };
};

describe('ClinicalVisitOrchestrationService', () => {
  it('enforces Version Pinning even when a newer rules version becomes active mid-visit', async () => {
    const { service, pinnedLookups, setActiveContentVersionId } = createMemoryVisitHarness();

    const started = await service.startOrResumeVisit({
      episodeId: 'ep-1',
      userId: 'usr-md',
      roleCode: 1,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) {
      return;
    }
    expect(started.visit.contenidoVersionFijadaId).toBe('rules-v1.0.0');

    // Se descarga una versión nueva mientras la visita está abierta.
    setActiveContentVersionId('rules-v2.0.0');

    const resumed = await service.startOrResumeVisit({
      episodeId: 'ep-1',
      userId: 'usr-md',
      roleCode: 1,
    });
    expect(resumed.ok).toBe(true);
    if (resumed.ok) {
      expect(resumed.visit.id).toBe(started.visit.id);
      expect(resumed.visit.contenidoVersionFijadaId).toBe('rules-v1.0.0');
    }

    await service.loadVisitScreen({
      visitId: started.visit.id,
      screenId: 'P01',
      roleCode: 1,
    });
    expect(pinnedLookups).toContain('rules-v1.0.0');
    expect(pinnedLookups).not.toContain('rules-v2.0.0');
  });

  it('blocks restricted roles (3, 5) on sensitive screen P08 (HIV) fail-closed', async () => {
    const { service } = createMemoryVisitHarness();
    const started = await service.startOrResumeVisit({
      episodeId: 'ep-1',
      userId: 'usr-md',
      roleCode: 1,
    });
    if (!started.ok) {
      throw new Error('expected visit');
    }

    for (const restrictedRole of [3, 5]) {
      const response = await service.evaluateAndAdvanceStep({
        visitId: started.visit.id,
        screenId: 'P08',
        stepData: { vih_prueba_1: 'Reactiva' },
        userId: 'usr-aux',
        roleCode: restrictedRole,
      });
      expect(response).toEqual({ ok: false, code: 'FORBIDDEN' });
    }
  });

  it('advances P01 -> P02, triggers non-blocking out-of-range confirmation, and rewinds P01 cleanly', async () => {
    const { service, savedEvents } = createMemoryVisitHarness();
    const started = await service.startOrResumeVisit({
      episodeId: 'ep-1',
      userId: 'usr-md',
      roleCode: 1,
    });
    if (!started.ok) {
      throw new Error('expected visit');
    }

    const stepP01 = await service.evaluateAndAdvanceStep({
      visitId: started.visit.id,
      screenId: 'P01',
      stepData: {
        sospecha_embarazo_confirmada: true,
        solicita_ive: false,
        fecha_nacimiento: '1998-05-15',
        fecha_consulta: '2026-06-15',
        fum: '2026-03-01',
        fum_confiable: true,
      },
      userId: 'usr-md',
      roleCode: 1,
    });
    expect(stepP01.ok).toBe(true);
    if (stepP01.ok) {
      expect(stepP01.nextScreenId).toBe('P02');
      expect(stepP01.header.egTexto).not.toBe('Sin datar');
    }

    // Retroceso en cascada a P01 con nueva FUM más temprana.
    const rewound = await service.rewindAndReevaluate({
      visitId: started.visit.id,
      targetScreenId: 'P01',
      updatedData: { fum: '2026-01-15' },
      userId: 'usr-md',
      roleCode: 1,
    });
    expect(rewound.ok).toBe(true);
    expect(savedEvents.some((e) => e.eventClass === 'REEVALUACION')).toBe(true);
  });

  it('re-submitting a completed screen rewinds in cascade without duplicating history', async () => {
    const { service, savedEvents, visits } = createMemoryVisitHarness();
    const started = await service.startOrResumeVisit({
      episodeId: 'ep-1',
      userId: 'usr-md',
      roleCode: 1,
    });
    if (!started.ok) {
      throw new Error('expected visit');
    }
    const p01Data = {
      sospecha_embarazo_confirmada: true,
      solicita_ive: false,
      fecha_nacimiento: '1998-05-15',
      fecha_consulta: '2026-06-15',
      fum: '2026-03-01',
      fum_confiable: true,
    };
    const forward = await service.evaluateAndAdvanceStep({
      visitId: started.visit.id,
      screenId: 'P01',
      stepData: p01Data,
      userId: 'usr-md',
      roleCode: 1,
    });
    expect(forward.ok).toBe(true);
    if (!forward.ok) {
      return;
    }
    expect(forward.reevaluatedScreens).toEqual([]);
    const historyBefore = visits.get(started.visit.id)?.sesion.historial.length ?? 0;
    const alertsBefore = visits.get(started.visit.id)?.sesion.alertasAcumuladas.length ?? 0;

    // El usuario retrocede a P01 y corrige la FUM.
    const corrected = await service.evaluateAndAdvanceStep({
      visitId: started.visit.id,
      screenId: 'P01',
      stepData: { ...p01Data, fum: '2026-02-20' },
      userId: 'usr-md',
      roleCode: 1,
    });

    expect(corrected.ok).toBe(true);
    if (!corrected.ok) {
      return;
    }
    expect(corrected.reevaluatedScreens).toContain('P01');
    expect(corrected.nextScreenId).toBe(corrected.sesion.pantallaActual);
    const stored = visits.get(started.visit.id);
    expect(stored?.sesion.historial).toHaveLength(historyBefore);
    expect(stored?.sesion.alertasAcumuladas.length).toBe(alertsBefore);
    expect(stored?.sesion.datos.fum).toBe('2026-02-20');
    expect(savedEvents.map((e) => e.eventClass)).toEqual(['EVALUACION', 'REEVALUACION']);
  });

  it('validates a corrected screen before rewinding', async () => {
    const { service, savedEvents } = createMemoryVisitHarness();
    const started = await service.startOrResumeVisit({
      episodeId: 'ep-1',
      userId: 'usr-md',
      roleCode: 1,
    });
    if (!started.ok) {
      throw new Error('expected visit');
    }
    const p01Data = {
      sospecha_embarazo_confirmada: true,
      solicita_ive: false,
      fecha_nacimiento: '1998-05-15',
      fecha_consulta: '2026-06-15',
      fum: '2026-03-01',
      fum_confiable: true,
    };
    await service.evaluateAndAdvanceStep({
      visitId: started.visit.id,
      screenId: 'P01',
      stepData: p01Data,
      userId: 'usr-md',
      roleCode: 1,
    });

    const invalid = await service.evaluateAndAdvanceStep({
      visitId: started.visit.id,
      screenId: 'P01',
      stepData: { ...p01Data, fum: '2030-01-01' },
      userId: 'usr-md',
      roleCode: 1,
    });

    expect(invalid.ok).toBe(false);
    expect(savedEvents.map((e) => e.eventClass)).toEqual(['EVALUACION']);
  });

  it('never allows any unknown role to start a visit (PBT)', async () => {
    const { service } = createMemoryVisitHarness();
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: -50, max: 50 }).filter((r) => r < 1 || r > 5),
        async (invalidRole) => {
          const res = await service.startOrResumeVisit({
            episodeId: 'ep-1',
            userId: 'usr-x',
            roleCode: invalidRole,
          });
          expect(res).toEqual({ ok: false, code: 'FORBIDDEN' });
        },
      ),
    );
  });
});

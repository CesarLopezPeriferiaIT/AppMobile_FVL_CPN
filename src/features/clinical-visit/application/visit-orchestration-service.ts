/**
 * Application orchestration service for prenatal clinical visits: strict
 * Version Pinning, fail-closed RBAC per screen, non-blocking out-of-range
 * confirmation, atomic SQLCipher + outbox persistence, and cascading rewind.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { hasModulePermission } from '../../authentication/domain/rbac-policy';
import {
  advanceClinicalStep,
  computeDerivedClinicalVariables,
  createClinicalSession,
  rewindClinicalStep,
  validateScreenInput,
} from '../../rules-engine/domain/clinical-rule-evaluator';
import type {
  AdvertenciaRango,
  ConjuntoReglas,
  DatosClinicos,
  ErrorValidacion,
  ResultadoEvaluacion,
  SesionCPN,
  VariablesDerivadas,
} from '../../rules-engine/domain/engine/tipos';
import {
  buildClinicalHeaderSummary,
  getScreenFields,
  mapScreenToModule,
  type ClinicalHeaderSummary,
} from '../domain/screen-metadata';
import { isScreenCompleted, pickScreenData } from '../domain/step-navigation';

export type StoredVisitRecord = {
  readonly id: string;
  readonly episodeId: string;
  readonly patientId: string;
  readonly codigoCorto: string;
  readonly nacimientoFecha: string;
  readonly municipioCodigo: string | null;
  readonly pasoActual: string;
  readonly inicioEn: string;
  readonly finEn: string | null;
  readonly parametroVersionFijadaId: string;
  readonly contenidoVersionFijadaId: string;
  readonly sesion: SesionCPN;
};

export type ActiveRulesBundle = {
  readonly parametroVersionId: string;
  readonly contenidoVersionId: string;
  readonly reglas: ConjuntoReglas;
};

export type VisitRepositoryPort = {
  readonly findOpenVisitByEpisode: (episodeId: string) => Promise<StoredVisitRecord | null>;
  readonly findVisitById: (visitId: string) => Promise<StoredVisitRecord | null>;
  readonly getPatientSeedForEpisode: (episodeId: string) => Promise<{
    readonly patientId: string;
    readonly codigoCorto: string;
    readonly nacimientoFecha: string;
    readonly municipioCodigo: string | null;
  } | null>;
  readonly createVisitAtomic: (input: {
    readonly visitId: string;
    readonly episodeId: string;
    readonly userId: string;
    readonly startedAtIso: string;
    readonly parametroVersionId: string;
    readonly contenidoVersionId: string;
    readonly sesion: SesionCPN;
    readonly operationId: string;
  }) => Promise<void>;
  readonly saveStepTransitionAtomic: (input: {
    readonly visitId: string;
    readonly eventId: string;
    readonly screenId: string;
    readonly eventClass: 'EVALUACION' | 'REEVALUACION';
    readonly occurredAtIso: string;
    readonly userId: string;
    readonly parametroVersionId: string;
    readonly contenidoVersionId: string;
    readonly stepData: DatosClinicos;
    readonly updatedSession: SesionCPN;
    readonly resultado: ResultadoEvaluacion;
    readonly operationId: string;
    readonly alertIds: readonly string[];
    readonly referralIds: readonly string[];
    readonly sivigilaIds: readonly string[];
  }) => Promise<void>;
};

export type PinnedRulesProviderPort = {
  readonly getActiveRulesBundle: () => Promise<ActiveRulesBundle>;
  readonly getPinnedRulesBundle: (contenidoVersionId: string) => Promise<ActiveRulesBundle>;
};

export type StepEvaluationResponse =
  | {
      readonly ok: true;
      readonly nextScreenId: string;
      readonly resultado: ResultadoEvaluacion;
      readonly header: ClinicalHeaderSummary;
      readonly sesion: SesionCPN;
      /**
       * Screens re-evaluated in cascade when the submitted screen had already been
       * completed (backward navigation). Empty for a regular forward step.
       */
      readonly reevaluatedScreens: readonly string[];
    }
  | {
      readonly ok: false;
      readonly code:
        'FORBIDDEN' | 'VISIT_NOT_FOUND' | 'VALIDATION_ERROR' | 'OUT_OF_RANGE_CONFIRMATION_REQUIRED';
      readonly errors?: readonly ErrorValidacion[];
      readonly warnings?: readonly AdvertenciaRango[];
    };

export type LoadedVisitScreen = {
  readonly visit: StoredVisitRecord;
  readonly reglas: ConjuntoReglas;
  readonly derivadas: VariablesDerivadas;
  readonly header: ClinicalHeaderSummary;
  readonly canEditScreen: boolean;
};

export const createVisitOrchestrationService = (deps: {
  readonly repository: VisitRepositoryPort;
  readonly rulesProvider: PinnedRulesProviderPort;
  readonly generateUuid: () => string;
  readonly nowIso: () => string;
}) => ({
  startOrResumeVisit: async (input: {
    readonly episodeId: string;
    readonly userId: string;
    readonly roleCode: number;
    readonly emergencyMode?: boolean;
  }): Promise<
    | { readonly ok: true; readonly visit: StoredVisitRecord }
    | { readonly ok: false; readonly code: 'FORBIDDEN' | 'EPISODE_NOT_FOUND' }
  > => {
    if (
      !hasModulePermission(input.roleCode, 'INGRESO_RIESGO', 'CREATE', {
        emergencyMode: input.emergencyMode,
      })
    ) {
      return { ok: false, code: 'FORBIDDEN' };
    }

    const existing = await deps.repository.findOpenVisitByEpisode(input.episodeId);
    if (existing) {
      return { ok: true, visit: existing };
    }

    const patientSeed = await deps.repository.getPatientSeedForEpisode(input.episodeId);
    if (!patientSeed) {
      return { ok: false, code: 'EPISODE_NOT_FOUND' };
    }

    const activeRules = await deps.rulesProvider.getActiveRulesBundle();
    const now = deps.nowIso();
    const initialSession = createClinicalSession({
      fecha_nacimiento: patientSeed.nacimientoFecha,
      fecha_consulta: now.slice(0, 10),
      ...(patientSeed.municipioCodigo ? { municipio_dane: patientSeed.municipioCodigo } : {}),
    });

    const visitId = deps.generateUuid();
    await deps.repository.createVisitAtomic({
      visitId,
      episodeId: input.episodeId,
      userId: input.userId,
      startedAtIso: now,
      parametroVersionId: activeRules.parametroVersionId,
      contenidoVersionId: activeRules.contenidoVersionId,
      sesion: initialSession,
      operationId: deps.generateUuid(),
    });

    const created: StoredVisitRecord = {
      id: visitId,
      episodeId: input.episodeId,
      patientId: patientSeed.patientId,
      codigoCorto: patientSeed.codigoCorto,
      nacimientoFecha: patientSeed.nacimientoFecha,
      municipioCodigo: patientSeed.municipioCodigo,
      pasoActual: initialSession.pantallaActual,
      inicioEn: now,
      finEn: null,
      parametroVersionFijadaId: activeRules.parametroVersionId,
      contenidoVersionFijadaId: activeRules.contenidoVersionId,
      sesion: initialSession,
    };

    return { ok: true, visit: created };
  },

  loadVisitScreen: async (input: {
    readonly visitId: string;
    readonly screenId: string;
    readonly roleCode: number;
    readonly emergencyMode?: boolean;
  }): Promise<LoadedVisitScreen | null> => {
    const visit = await deps.repository.findVisitById(input.visitId);
    if (!visit) {
      return null;
    }
    const pinned = await deps.rulesProvider.getPinnedRulesBundle(visit.contenidoVersionFijadaId);
    const derivadas = computeDerivedClinicalVariables(
      visit.sesion.datos,
      pinned.reglas,
      visit.sesion.alertasAcumuladas,
      deps.nowIso().slice(0, 10),
    );
    const module = mapScreenToModule(input.screenId);
    const canEditScreen = module
      ? hasModulePermission(input.roleCode, module, 'CREATE', {
          emergencyMode: input.emergencyMode,
        })
      : false;
    const header = buildClinicalHeaderSummary({
      codigoCorto: visit.codigoCorto,
      derivadas,
      alertas: visit.sesion.alertasAcumuladas,
      modoEmergencia: input.emergencyMode,
    });
    return { visit, reglas: pinned.reglas, derivadas, header, canEditScreen };
  },

  evaluateAndAdvanceStep: async (input: {
    readonly visitId: string;
    readonly screenId: string;
    readonly stepData: DatosClinicos;
    readonly confirmedOutOfRangeKeys?: readonly string[];
    readonly userId: string;
    readonly roleCode: number;
    readonly emergencyMode?: boolean;
  }): Promise<StepEvaluationResponse> => {
    const module = mapScreenToModule(input.screenId);
    if (
      !module ||
      !hasModulePermission(input.roleCode, module, 'CREATE', {
        emergencyMode: input.emergencyMode,
      })
    ) {
      return { ok: false, code: 'FORBIDDEN' };
    }

    const visit = await deps.repository.findVisitById(input.visitId);
    if (!visit) {
      return { ok: false, code: 'VISIT_NOT_FOUND' };
    }

    const pinned = await deps.rulesProvider.getPinnedRulesBundle(visit.contenidoVersionFijadaId);
    const today = deps.nowIso().slice(0, 10);
    const mergedData: DatosClinicos = { ...visit.sesion.datos, ...input.stepData };
    const confirmedKeys = input.confirmedOutOfRangeKeys ?? [];

    const validation = validateScreenInput(input.screenId, mergedData, pinned.reglas, {
      fechaReferencia: today,
      confirmadosFueraRango: confirmedKeys,
    });
    if (validation.errores.length > 0) {
      return { ok: false, code: 'VALIDATION_ERROR', errors: validation.errores };
    }
    const pendingWarnings = validation.advertenciasRango.filter((w) => !w.confirmada);
    if (pendingWarnings.length > 0) {
      return {
        ok: false,
        code: 'OUT_OF_RANGE_CONFIRMATION_REQUIRED',
        warnings: pendingWarnings,
      };
    }

    // Pantalla ya evaluada (el usuario retrocedió): se corrige el paso y se reevalúan
    // en cascada los siguientes, sin duplicar el historial ni las alertas acumuladas.
    if (isScreenCompleted(visit.sesion.historial, input.screenId)) {
      const fieldKeys = getScreenFields(input.screenId, pinned.reglas, mergedData).map(
        (f) => f.key,
      );
      const { sesionActualizada, resultadoEditado, pasosReevaluados } = rewindClinicalStep(
        visit.sesion,
        input.screenId,
        pickScreenData(fieldKeys, input.stepData),
        pinned.reglas,
        { fechaReferencia: today, confirmadosFueraRango: confirmedKeys },
      );
      if (!resultadoEditado.valido) {
        return { ok: false, code: 'VALIDATION_ERROR', errors: resultadoEditado.validacion.errores };
      }

      await deps.repository.saveStepTransitionAtomic({
        visitId: visit.id,
        eventId: deps.generateUuid(),
        screenId: input.screenId,
        eventClass: 'REEVALUACION',
        occurredAtIso: deps.nowIso(),
        userId: input.userId,
        parametroVersionId: visit.parametroVersionFijadaId,
        contenidoVersionId: visit.contenidoVersionFijadaId,
        stepData: input.stepData,
        updatedSession: sesionActualizada,
        resultado: resultadoEditado,
        operationId: deps.generateUuid(),
        alertIds: resultadoEditado.alertas.map(() => deps.generateUuid()),
        referralIds: resultadoEditado.remisiones.map(() => deps.generateUuid()),
        sivigilaIds: resultadoEditado.notificaciones.map(() => deps.generateUuid()),
      });

      return {
        ok: true,
        // Se retoma donde quedó la visita tras la cascada (primer paso pendiente).
        nextScreenId: sesionActualizada.pantallaActual,
        resultado: resultadoEditado,
        header: buildClinicalHeaderSummary({
          codigoCorto: visit.codigoCorto,
          derivadas: sesionActualizada.variablesDerivadas ?? resultadoEditado.variablesDerivadas,
          alertas: sesionActualizada.alertasAcumuladas,
          modoEmergencia: input.emergencyMode,
        }),
        sesion: sesionActualizada,
        reevaluatedScreens: pasosReevaluados,
      };
    }

    // Aseguramos que la sesión evalúe exactamente la pantalla solicitada.
    const alignedSession: SesionCPN = {
      ...visit.sesion,
      pantallaActual: input.screenId,
    };
    const { sesionActualizada, resultado } = advanceClinicalStep(
      alignedSession,
      input.stepData,
      pinned.reglas,
      { fechaReferencia: today, confirmadosFueraRango: confirmedKeys },
    );

    const occurredAtIso = deps.nowIso();
    await deps.repository.saveStepTransitionAtomic({
      visitId: visit.id,
      eventId: deps.generateUuid(),
      screenId: input.screenId,
      eventClass: 'EVALUACION',
      occurredAtIso,
      userId: input.userId,
      parametroVersionId: visit.parametroVersionFijadaId,
      contenidoVersionId: visit.contenidoVersionFijadaId,
      stepData: input.stepData,
      updatedSession: sesionActualizada,
      resultado,
      operationId: deps.generateUuid(),
      alertIds: resultado.alertas.map(() => deps.generateUuid()),
      referralIds: resultado.remisiones.map(() => deps.generateUuid()),
      sivigilaIds: resultado.notificaciones.map(() => deps.generateUuid()),
    });

    const header = buildClinicalHeaderSummary({
      codigoCorto: visit.codigoCorto,
      derivadas: resultado.variablesDerivadas,
      alertas: sesionActualizada.alertasAcumuladas,
      modoEmergencia: input.emergencyMode,
    });

    return {
      ok: true,
      nextScreenId: resultado.siguientePantalla,
      resultado,
      header,
      sesion: sesionActualizada,
      reevaluatedScreens: [],
    };
  },

  rewindAndReevaluate: async (input: {
    readonly visitId: string;
    readonly targetScreenId: string;
    readonly updatedData: DatosClinicos;
    readonly userId: string;
    readonly roleCode: number;
    readonly emergencyMode?: boolean;
  }): Promise<
    | {
        readonly ok: true;
        readonly resultado: ResultadoEvaluacion;
        readonly reevaluatedScreens: readonly string[];
        readonly sesion: SesionCPN;
      }
    | { readonly ok: false; readonly code: 'FORBIDDEN' | 'VISIT_NOT_FOUND' }
  > => {
    const module = mapScreenToModule(input.targetScreenId);
    if (
      !module ||
      !hasModulePermission(input.roleCode, module, 'CREATE', {
        emergencyMode: input.emergencyMode,
      })
    ) {
      return { ok: false, code: 'FORBIDDEN' };
    }

    const visit = await deps.repository.findVisitById(input.visitId);
    if (!visit) {
      return { ok: false, code: 'VISIT_NOT_FOUND' };
    }

    const pinned = await deps.rulesProvider.getPinnedRulesBundle(visit.contenidoVersionFijadaId);
    const today = deps.nowIso().slice(0, 10);
    const { sesionActualizada, resultadoEditado, pasosReevaluados } = rewindClinicalStep(
      visit.sesion,
      input.targetScreenId,
      input.updatedData,
      pinned.reglas,
      { fechaReferencia: today },
    );

    await deps.repository.saveStepTransitionAtomic({
      visitId: visit.id,
      eventId: deps.generateUuid(),
      screenId: input.targetScreenId,
      eventClass: 'REEVALUACION',
      occurredAtIso: deps.nowIso(),
      userId: input.userId,
      parametroVersionId: visit.parametroVersionFijadaId,
      contenidoVersionId: visit.contenidoVersionFijadaId,
      stepData: input.updatedData,
      updatedSession: sesionActualizada,
      resultado: resultadoEditado,
      operationId: deps.generateUuid(),
      alertIds: resultadoEditado.alertas.map(() => deps.generateUuid()),
      referralIds: resultadoEditado.remisiones.map(() => deps.generateUuid()),
      sivigilaIds: resultadoEditado.notificaciones.map(() => deps.generateUuid()),
    });

    return {
      ok: true,
      resultado: resultadoEditado,
      reevaluatedScreens: pasosReevaluados,
      sesion: sesionActualizada,
    };
  },
});

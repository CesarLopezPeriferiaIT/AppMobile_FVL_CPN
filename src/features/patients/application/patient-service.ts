/**
 * Application service for offline-first pseudonymized patient registration,
 * duplicate detection, local search, and RBAC-filtered longitudinal history.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  canAccessPatientDirectory,
  hasModulePermission,
  isSensitiveModule,
  type CpnModule,
} from '../../authentication/domain/rbac-policy';
import { formatShortCode, validateBirthDate } from '../domain/patient-rules';

export type PatientRecord = {
  readonly id: string;
  readonly codigoCorto: string;
  readonly nacimientoFecha: string;
  readonly municipioCodigo: string | null;
  readonly creadoEn: string;
  readonly syncStatus: string;
};

export type PatientSummary = {
  readonly patient: PatientRecord;
  readonly activeEpisodeId: string | null;
  readonly activePregnancyId: string | null;
  readonly visitsCount: number;
};

export type VisitTimelineItem = {
  readonly visitId: string;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly currentStep: string;
  readonly syncStatus: string;
  readonly events: readonly {
    readonly eventId: string;
    readonly module: CpnModule;
    readonly screenId: string;
    readonly occurredAt: string;
    readonly summary: string;
    readonly masked: boolean;
  }[];
};

export type LongitudinalHistoryView = {
  readonly summary: PatientSummary;
  readonly timeline: readonly VisitTimelineItem[];
  readonly maskedSensitiveCount: number;
};

export type PatientRepositoryPort = {
  readonly createPatientBundleAtomic: (bundle: {
    readonly patient: PatientRecord;
    readonly pregnancyId: string;
    readonly episodeId: string;
    readonly userId: string;
    readonly operationId: string;
  }) => Promise<void>;
  readonly findPotentialDuplicates: (
    birthDate: string,
    municipalityCode: string | null,
  ) => Promise<readonly PatientSummary[]>;
  readonly searchPatients: (query: string) => Promise<readonly PatientSummary[]>;
  readonly getPatientHistoryRaw: (patientId: string) => Promise<{
    readonly summary: PatientSummary;
    readonly timeline: readonly VisitTimelineItem[];
  } | null>;
  readonly logSensitiveAccess: (input: {
    readonly auditId: string;
    readonly userId: string;
    readonly patientId: string;
    readonly occurredAtIso: string;
  }) => Promise<void>;
};

export type RegisterPatientResult =
  | {
      readonly ok: true;
      readonly patient: PatientRecord;
      readonly pregnancyId: string;
      readonly episodeId: string;
    }
  | {
      readonly ok: false;
      readonly code: 'FORBIDDEN' | 'INVALID_FORMAT' | 'FUTURE_DATE' | 'AGE_CONFIRMATION_REQUIRED';
      readonly ageYears?: number;
    };

export const createPatientService = (deps: {
  readonly repository: PatientRepositoryPort;
  readonly generateUuid: () => string;
  readonly nowIso: () => string;
}) => ({
  registerPatientOffline: async (input: {
    readonly birthDate: string;
    readonly municipalityCode: string | null;
    readonly userId: string;
    readonly roleCode: number;
    readonly confirmOutOfRangeAge?: boolean;
    readonly emergencyMode?: boolean;
  }): Promise<RegisterPatientResult> => {
    if (
      !hasModulePermission(input.roleCode, 'PACIENTE_EPISODIO', 'CREATE', {
        emergencyMode: input.emergencyMode,
      })
    ) {
      return { ok: false, code: 'FORBIDDEN' };
    }
    const today = deps.nowIso().slice(0, 10);
    const check = validateBirthDate(input.birthDate, today);
    if (!check.ok) {
      return { ok: false, code: check.code };
    }
    if (check.requiresRangeConfirmation && !input.confirmOutOfRangeAge) {
      return { ok: false, code: 'AGE_CONFIRMATION_REQUIRED', ageYears: check.ageYears };
    }

    const patientId = deps.generateUuid();
    const pregnancyId = deps.generateUuid();
    const episodeId = deps.generateUuid();
    const operationId = deps.generateUuid();
    const now = deps.nowIso();
    const patient: PatientRecord = {
      id: patientId,
      codigoCorto: formatShortCode(patientId),
      nacimientoFecha: input.birthDate,
      municipioCodigo: input.municipalityCode,
      creadoEn: now,
      syncStatus: 'PENDING',
    };

    await deps.repository.createPatientBundleAtomic({
      patient,
      pregnancyId,
      episodeId,
      userId: input.userId,
      operationId,
    });

    return { ok: true, patient, pregnancyId, episodeId };
  },

  findPotentialDuplicates: async (birthDate: string, municipalityCode: string | null) =>
    deps.repository.findPotentialDuplicates(birthDate, municipalityCode),

  searchLocalPatients: async (
    query: string,
    roleCode: number,
    options: { readonly emergencyMode?: boolean } = {},
  ): Promise<readonly PatientSummary[]> => {
    if (!canAccessPatientDirectory(roleCode, options)) {
      return [];
    }
    return deps.repository.searchPatients(query.trim());
  },

  getLongitudinalHistory: async (input: {
    readonly patientId: string;
    readonly userId: string;
    readonly roleCode: number;
    readonly emergencyMode?: boolean;
  }): Promise<LongitudinalHistoryView | null> => {
    if (!canAccessPatientDirectory(input.roleCode, { emergencyMode: input.emergencyMode })) {
      return null;
    }
    const raw = await deps.repository.getPatientHistoryRaw(input.patientId);
    if (!raw) {
      return null;
    }

    let maskedSensitiveCount = 0;
    let revealedSensitive = false;
    const timeline: VisitTimelineItem[] = raw.timeline.map((visit) => ({
      ...visit,
      events: visit.events.map((ev) => {
        const sensitive = isSensitiveModule(ev.module);
        const allowed = hasModulePermission(input.roleCode, ev.module, 'READ');
        if (sensitive && !allowed) {
          maskedSensitiveCount += 1;
          return {
            ...ev,
            summary: 'Registro clínico confidencial (acceso restringido por rol)',
            masked: true,
          };
        }
        if (sensitive && allowed) {
          revealedSensitive = true;
        }
        return { ...ev, masked: false };
      }),
    }));

    if (revealedSensitive) {
      await deps.repository.logSensitiveAccess({
        auditId: deps.generateUuid(),
        userId: input.userId,
        patientId: input.patientId,
        occurredAtIso: deps.nowIso(),
      });
    }

    return { summary: raw.summary, timeline, maskedSensitiveCount };
  },
});

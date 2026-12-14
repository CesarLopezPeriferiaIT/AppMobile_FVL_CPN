/**
 * Application service for P24 consolidated alerts/referrals, P25 visit closure
 * & alarm card generation, APP_DESENLACE outcomes, and APP_AUDIT / SIVIGILA
 * with fail-closed RBAC and append-only audit logging.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { hasModulePermission } from '../../authentication/domain/rbac-policy';
import {
  buildAlarmCardDocument,
  buildReferralSummaryDocument,
  computeNextAppointmentDateIso,
  computeNextAppointmentWeeks,
  validateBirthWeight,
} from '../domain/closure-rules';

export type AlertRowItem = {
  readonly id: string;
  readonly visitaId: string;
  readonly codigo: string;
  readonly gravedad: string;
  readonly texto: string;
  readonly gestionadaEn: string | null;
  readonly resolucion: string | null;
};

export type ReferralRowItem = {
  readonly id: string;
  readonly visitaId: string;
  readonly destinoTxt: string;
  readonly urgencia: string;
  readonly motivo: string;
  readonly estado: string;
  readonly actualizadoEn: string;
};

export type AuditEntryItem = {
  readonly id: string;
  readonly usuarioId: string | null;
  readonly visitaId: string | null;
  readonly ocurridoEn: string;
  readonly accion: string;
  readonly objetoTipo: string;
  readonly objetoId: string | null;
  readonly exito: boolean;
};

export type SivigilaItem = {
  readonly id: string;
  readonly visitaId: string;
  readonly condicion: string;
  readonly estado: 'PENDIENTE' | 'NOTIFICADA' | 'DESCARTADA';
  readonly nota: string | null;
  readonly creadoEn: string;
};

export type OutcomeCode =
  | 'PARTO_VAGINAL'
  | 'CESAREA'
  | 'ABORTO'
  | 'MORTINATO'
  | 'REMISION_EXTERNA'
  | 'PERDIDA_SEGUIMIENTO';

export type ClosureAuditRepositoryPort = {
  readonly getAlertsByVisit: (visitId: string) => Promise<readonly AlertRowItem[]>;
  readonly getReferralsByVisit: (visitId: string) => Promise<readonly ReferralRowItem[]>;
  readonly resolveAlertAtomic: (input: {
    readonly alertId: string;
    readonly resolucion: string;
    readonly resolvedAtIso: string;
    readonly operationId: string;
  }) => Promise<void>;
  readonly closeVisitAtomic: (input: {
    readonly visitId: string;
    readonly closedAtIso: string;
    readonly operationId: string;
    readonly auditId: string;
    readonly userId: string;
  }) => Promise<void>;
  readonly registerOutcomeAtomic: (input: {
    readonly outcomeId: string;
    readonly episodeId: string;
    readonly codigo: OutcomeCode;
    readonly estadoMaterno: string;
    readonly pesoNacerG: number | null;
    readonly estadoNeonatal: string | null;
    readonly detalle: string | null;
    readonly recordedAtIso: string;
    readonly operationId: string;
    readonly auditId: string;
    readonly userId: string;
  }) => Promise<void>;
  readonly listAuditEntries: (limit: number) => Promise<readonly AuditEntryItem[]>;
  readonly listSivigilaItems: () => Promise<readonly SivigilaItem[]>;
  readonly updateSivigilaStatusAtomic: (input: {
    readonly sivigilaId: string;
    readonly estado: 'NOTIFICADA' | 'DESCARTADA';
    readonly nota: string | null;
    readonly updatedAtIso: string;
    readonly operationId: string;
    readonly auditId: string;
    readonly userId: string;
  }) => Promise<void>;
  readonly appendAuditEntry: (entry: AuditEntryItem) => Promise<void>;
};

export const createClosureAuditService = (deps: {
  readonly repository: ClosureAuditRepositoryPort;
  readonly generateUuid: () => string;
  readonly nowIso: () => string;
}) => ({
  getVisitAlertsAndReferrals: async (visitId: string) => {
    const [alerts, referrals] = await Promise.all([
      deps.repository.getAlertsByVisit(visitId),
      deps.repository.getReferralsByVisit(visitId),
    ]);
    return { alerts, referrals };
  },

  resolveAlert: async (input: {
    readonly alertId: string;
    readonly resolucion: string;
    readonly roleCode: number;
  }): Promise<{ readonly ok: true } | { readonly ok: false; readonly code: 'FORBIDDEN' }> => {
    if (!hasModulePermission(input.roleCode, 'BIENESTAR_PARTO_CIERRE', 'CREATE')) {
      return { ok: false, code: 'FORBIDDEN' };
    }
    await deps.repository.resolveAlertAtomic({
      alertId: input.alertId,
      resolucion: input.resolucion.trim(),
      resolvedAtIso: deps.nowIso(),
      operationId: deps.generateUuid(),
    });
    return { ok: true };
  },

  closeVisitAndGenerateAlarmCard: async (input: {
    readonly visitId: string;
    readonly codigoCorto: string;
    readonly egSemanas: number | null;
    readonly hasCriticalOrHighRisk: boolean;
    readonly conductas: readonly string[];
    readonly userId: string;
    readonly roleCode: number;
  }): Promise<
    | {
        readonly ok: true;
        readonly proximaCitaSemanas: 2 | 4;
        readonly proximaCitaFechaIso: string;
        readonly alarmCardText: string;
      }
    | { readonly ok: false; readonly code: 'FORBIDDEN' }
  > => {
    if (!hasModulePermission(input.roleCode, 'BIENESTAR_PARTO_CIERRE', 'CREATE')) {
      return { ok: false, code: 'FORBIDDEN' };
    }
    const closedAtIso = deps.nowIso();
    const proximaCitaSemanas = computeNextAppointmentWeeks({
      egSemanas: input.egSemanas,
      hasCriticalOrHighRisk: input.hasCriticalOrHighRisk,
    });
    const proximaCitaFechaIso = computeNextAppointmentDateIso(closedAtIso, proximaCitaSemanas);
    const alarmCardText = buildAlarmCardDocument({
      codigoCorto: input.codigoCorto,
      closedAtIso,
      proximaCitaFechaIso,
      proximaCitaSemanas,
      conductas: input.conductas,
    });

    await deps.repository.closeVisitAtomic({
      visitId: input.visitId,
      closedAtIso,
      operationId: deps.generateUuid(),
      auditId: deps.generateUuid(),
      userId: input.userId,
    });

    return { ok: true, proximaCitaSemanas, proximaCitaFechaIso, alarmCardText };
  },

  registerOutcome: async (input: {
    readonly episodeId: string;
    readonly codigo: OutcomeCode;
    readonly estadoMaterno: string;
    readonly pesoNacerG: number | null;
    readonly estadoNeonatal: string | null;
    readonly detalle: string | null;
    readonly confirmOutOfRangeWeight?: boolean;
    readonly userId: string;
    readonly roleCode: number;
  }): Promise<
    | { readonly ok: true; readonly outcomeId: string }
    | {
        readonly ok: false;
        readonly code: 'FORBIDDEN' | 'INVALID_WEIGHT' | 'WEIGHT_CONFIRMATION_REQUIRED';
      }
  > => {
    if (!hasModulePermission(input.roleCode, 'BIENESTAR_PARTO_CIERRE', 'CREATE')) {
      return { ok: false, code: 'FORBIDDEN' };
    }
    if (input.pesoNacerG !== null) {
      const check = validateBirthWeight(input.pesoNacerG);
      if (!check.ok) {
        return { ok: false, code: 'INVALID_WEIGHT' };
      }
      if (check.requiresConfirmation && !input.confirmOutOfRangeWeight) {
        return { ok: false, code: 'WEIGHT_CONFIRMATION_REQUIRED' };
      }
    }

    const outcomeId = deps.generateUuid();
    await deps.repository.registerOutcomeAtomic({
      outcomeId,
      episodeId: input.episodeId,
      codigo: input.codigo,
      estadoMaterno: input.estadoMaterno,
      pesoNacerG: input.pesoNacerG,
      estadoNeonatal: input.estadoNeonatal,
      detalle: input.detalle,
      recordedAtIso: deps.nowIso(),
      operationId: deps.generateUuid(),
      auditId: deps.generateUuid(),
      userId: input.userId,
    });
    return { ok: true, outcomeId };
  },

  getAuditAndSivigilaView: async (roleCode: number) => {
    if (!hasModulePermission(roleCode, 'AUDITORIA_PARAMETROS', 'READ')) {
      return { ok: false as const, code: 'FORBIDDEN' as const };
    }
    const [auditEntries, sivigilaItems] = await Promise.all([
      deps.repository.listAuditEntries(50),
      deps.repository.listSivigilaItems(),
    ]);
    return { ok: true as const, auditEntries, sivigilaItems };
  },

  updateSivigilaStatus: async (input: {
    readonly sivigilaId: string;
    readonly estado: 'NOTIFICADA' | 'DESCARTADA';
    readonly nota: string | null;
    readonly userId: string;
    readonly roleCode: number;
  }): Promise<{ readonly ok: true } | { readonly ok: false; readonly code: 'FORBIDDEN' }> => {
    if (!hasModulePermission(input.roleCode, 'AUDITORIA_PARAMETROS', 'READ')) {
      return { ok: false, code: 'FORBIDDEN' };
    }
    await deps.repository.updateSivigilaStatusAtomic({
      sivigilaId: input.sivigilaId,
      estado: input.estado,
      nota: input.nota,
      updatedAtIso: deps.nowIso(),
      operationId: deps.generateUuid(),
      auditId: deps.generateUuid(),
      userId: input.userId,
    });
    return { ok: true };
  },

  exportReferralSummary: async (input: {
    readonly visitId: string;
    readonly codigoCorto: string;
    readonly egTexto: string;
    readonly fpp: string | null;
    readonly riesgoGlobal: 'CRITICO' | 'ALTO' | 'BAJO';
    readonly rulesVersion: string;
    readonly userId: string;
    readonly roleCode: number;
  }): Promise<
    | { readonly ok: true; readonly documentText: string }
    | { readonly ok: false; readonly code: 'FORBIDDEN' }
  > => {
    if (!hasModulePermission(input.roleCode, 'AUDITORIA_PARAMETROS', 'REFER_EXPORT')) {
      return { ok: false, code: 'FORBIDDEN' };
    }
    const [alerts, referrals, sivigila] = await Promise.all([
      deps.repository.getAlertsByVisit(input.visitId),
      deps.repository.getReferralsByVisit(input.visitId),
      deps.repository.listSivigilaItems(),
    ]);
    const generatedAtIso = deps.nowIso();
    const documentText = buildReferralSummaryDocument({
      codigoCorto: input.codigoCorto,
      generatedAtIso,
      egTexto: input.egTexto,
      fpp: input.fpp,
      riesgoGlobal: input.riesgoGlobal,
      rulesVersion: input.rulesVersion,
      alertas: alerts.map((a) => ({ gravedad: a.gravedad, texto: a.texto })),
      remisiones: referrals.map((r) => ({
        destinoTxt: r.destinoTxt,
        urgencia: r.urgencia,
        motivo: r.motivo,
      })),
      sivigilaPendientes: sivigila
        .filter((s) => s.visitaId === input.visitId)
        .map((s) => ({ condicion: s.condicion, estado: s.estado })),
    });

    await deps.repository.appendAuditEntry({
      id: deps.generateUuid(),
      usuarioId: input.userId,
      visitaId: input.visitId,
      ocurridoEn: generatedAtIso,
      accion: 'EXPORT_RESUMEN_REMISION',
      objetoTipo: 'mat_visita',
      objetoId: input.visitId,
      exito: true,
    });

    return { ok: true, documentText };
  },
});

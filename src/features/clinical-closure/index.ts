/**
 * Public exports of the clinical-closure, outcomes, SIVIGILA, and audit feature.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export {
  buildAlarmCardDocument,
  buildReferralSummaryDocument,
  computeNextAppointmentDateIso,
  computeNextAppointmentWeeks,
  validateBirthWeight,
  type AlarmCardInput,
  type BirthWeightValidation,
  type ReferralSummaryInput,
} from './domain/closure-rules';
export {
  createClosureAuditService,
  type AlertRowItem,
  type AuditEntryItem,
  type ClosureAuditRepositoryPort,
  type OutcomeCode,
  type ReferralRowItem,
  type SivigilaItem,
} from './application/closure-audit-service';
export { createSqliteClosureAuditRepository } from './infrastructure/sqlite-closure-audit-repository';
export { getClosureAuditService } from './infrastructure/closure-services';

/**
 * Public exports of the pseudonymized patients feature.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export {
  computeMaternalAgeYears,
  formatShortCode,
  validateBirthDate,
  type BirthDateValidation,
} from './domain/patient-rules';
export {
  createPatientService,
  type LongitudinalHistoryView,
  type PatientRecord,
  type PatientRepositoryPort,
  type PatientSummary,
  type RegisterPatientResult,
  type VisitTimelineItem,
} from './application/patient-service';
export { createSqlitePatientRepository } from './infrastructure/sqlite-patient-repository';

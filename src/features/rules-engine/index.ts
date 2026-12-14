/**
 * Public exports of the CPN clinical rules engine feature.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export {
  advanceClinicalStep,
  computeDerivedClinicalVariables,
  createClinicalSession,
  evaluateClinicalScreen,
  rewindClinicalStep,
  validateScreenInput,
} from './domain/clinical-rule-evaluator';
export type {
  ConjuntoReglas,
  DatosClinicos,
  ResultadoEvaluacion,
  SesionCPN,
  VariablesDerivadas,
} from './domain/engine/tipos';
export {
  createRulesSyncService,
  validateRulesBundleIntegrity,
  type RulesSyncOutcome,
} from './application/rules-sync-service';
export type {
  RemoteActiveRulesMeta,
  RemoteRulesBundlePayload,
  RemoteRulesRepositoryPort,
  RulesStorePort,
  StoredRulesBundle,
} from './application/rules-ports';
export { createHttpRulesRepository } from './infrastructure/http-rules-repository';
export { createSqliteRulesStore } from './infrastructure/sqlite-rules-store';

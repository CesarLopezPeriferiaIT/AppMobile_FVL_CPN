/**
 * Public exports of the clinical-visit feature.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export {
  buildClinicalHeaderSummary,
  evaluateConditionNode,
  getScreenFields,
  getScreenSchema,
  mapScreenToModule,
  type ClinicalHeaderSummary,
  type ScreenFieldDescriptor,
} from './domain/screen-metadata';
export {
  hasUnsavedChanges,
  isScreenCompleted,
  pickScreenData,
  resolvePreviousScreen,
} from './domain/step-navigation';
export {
  createVisitOrchestrationService,
  type ActiveRulesBundle,
  type LoadedVisitScreen,
  type PinnedRulesProviderPort,
  type StepEvaluationResponse,
  type StoredVisitRecord,
  type VisitRepositoryPort,
} from './application/visit-orchestration-service';
export {
  buildSpecializedGuidance,
  computeFetalWellbeingEligibility,
  resolveEndemicityContext,
  UNIVERSAL_CONDUCTS,
  type EndemicityContext,
  type FetalWellbeingEligibility,
  type SpecializedClinicalGuidance,
} from './domain/specialized-guidance';
export { createSqliteVisitRepository } from './infrastructure/sqlite-visit-repository';
export { getVisitOrchestrationService } from './infrastructure/visit-services';

/**
 * Non-blocking post-login orchestrator that triggers RulesSyncService (fetching
 * reglas_cpn.json from backend into SQLite) and checks pending Terms acceptance.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { RulesSyncOutcome } from '../../rules-engine';
import type { TermsVersionRecord } from './terms-service';

export type PostLoginBootstrapResult = {
  readonly rulesSync: RulesSyncOutcome | { readonly status: 'error_isolated' };
  readonly pendingTerms: TermsVersionRecord | null;
};

export const createPostLoginBootstrapService = (deps: {
  readonly syncRulesOnLogin: () => Promise<RulesSyncOutcome>;
  readonly getPendingTerms: (userId: string) => Promise<TermsVersionRecord | null>;
  readonly triggerOutboxSync?: () => Promise<void>;
}) => ({
  runAfterLogin: async (userId: string): Promise<PostLoginBootstrapResult> => {
    const [rulesSync, pendingTerms] = await Promise.all([
      deps.syncRulesOnLogin().catch(() => ({ status: 'error_isolated' as const })),
      deps.getPendingTerms(userId).catch(() => null),
    ]);
    if (deps.triggerOutboxSync) {
      await deps.triggerOutboxSync().catch(() => undefined);
    }
    return { rulesSync, pendingTerms };
  },
});

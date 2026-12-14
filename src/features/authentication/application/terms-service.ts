/**
 * Application service for versioned Terms & Conditions (Ley 1581/2012)
 * acceptance stored locally in SQLCipher and queued idempotently for sync.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export type TermsVersionRecord = {
  readonly id: string;
  readonly version: string;
  readonly vigenteDesde: string;
  readonly documentoUri: string;
  readonly huellaSha256: string;
};

export type TermsStorePort = {
  readonly getActiveVersion: () => Promise<TermsVersionRecord | null>;
  readonly ensureDefaultSeedVersion: () => Promise<TermsVersionRecord>;
  readonly hasUserAccepted: (userId: string, versionId: string) => Promise<boolean>;
  readonly recordAcceptanceAtomic: (input: {
    readonly userId: string;
    readonly versionId: string;
    readonly acceptedAtIso: string;
    readonly operationId: string;
  }) => Promise<void>;
};

export const createTermsService = (deps: {
  readonly store: TermsStorePort;
  readonly nowIso: () => string;
  readonly generateId: () => string;
}) => ({
  getPendingTerms: async (userId: string): Promise<TermsVersionRecord | null> => {
    const active = await deps.store.ensureDefaultSeedVersion();
    const accepted = await deps.store.hasUserAccepted(userId, active.id);
    return accepted ? null : active;
  },

  acceptActiveTerms: async (userId: string): Promise<TermsVersionRecord> => {
    const active = await deps.store.ensureDefaultSeedVersion();
    const alreadyAccepted = await deps.store.hasUserAccepted(userId, active.id);
    if (!alreadyAccepted) {
      await deps.store.recordAcceptanceAtomic({
        userId,
        versionId: active.id,
        acceptedAtIso: deps.nowIso(),
        operationId: deps.generateId(),
      });
    }
    return active;
  },
});

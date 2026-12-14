/**
 * Non-blocking React hook mounted in the root layout that runs CPN post-login
 * bootstrap (rules sync from Back_FVL_CPN, terms check, and outbox sync) once
 * per authenticated user session without ever blocking UI navigation.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { useEffect, useRef } from 'react';

import { runCpnPostLoginBootstrap } from '../../../rules-engine/infrastructure/cpn-backend-services';
import { useAuthStore } from '../auth-store';

export const useCpnPostLoginBootstrap = (): void => {
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const lastBootstrappedUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (status !== 'authenticated' || !userId) {
      lastBootstrappedUserRef.current = null;
      return;
    }
    if (lastBootstrappedUserRef.current === userId) {
      return;
    }
    lastBootstrappedUserRef.current = userId;
    void runCpnPostLoginBootstrap(userId).catch(() => undefined);
  }, [status, userId]);
};

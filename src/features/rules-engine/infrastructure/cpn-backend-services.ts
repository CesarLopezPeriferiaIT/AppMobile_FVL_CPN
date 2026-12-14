/**
 * Live composition root connecting AppMobile_FVL_CPN to Back_FVL_CPN when
 * EXPO_PUBLIC_CPN_API_HOST is configured, degrading cleanly to offline mode
 * when unset or unreachable.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { AxiosInstance } from 'axios';
import * as Crypto from 'expo-crypto';

import { getEnvironment, type Environment } from '../../../core/config/environment';
import {
  createPostLoginBootstrapService,
  type PostLoginBootstrapResult,
} from '../../authentication/application/post-login-bootstrap';
import { createTermsService } from '../../authentication/application/terms-service';
import { createSqliteTermsStore } from '../../authentication/infrastructure/sqlite-terms-store';
import { getAuthServices } from '../../authentication/infrastructure/auth-services';
import { createLiveCpnSyncTransport } from '../../offline/infrastructure/cpn-sync-transport';
import { getOfflineServices } from '../../offline/infrastructure/offline-services';
import { createRulesSyncService } from '../application/rules-sync-service';
import { createHttpRulesRepository } from './http-rules-repository';
import { createSqliteRulesStore } from './sqlite-rules-store';

/**
 * Authenticated client for Back_FVL_CPN (X-API-Key, Bearer and session renewal on
 * 401), or null when EXPO_PUBLIC_CPN_API_HOST is unset or the session services
 * are not available yet.
 */
export const createCpnHttpClientOrNull = (
  getCpnClient: () => AxiosInstance | null = () => {
    try {
      return getAuthServices().cpnHttpClient;
    } catch {
      return null;
    }
  },
  readEnv: () => Environment = getEnvironment,
): AxiosInstance | null => {
  try {
    return readEnv().cpnApiBaseUrl ? getCpnClient() : null;
  } catch {
    return null;
  }
};

export { createLiveCpnSyncTransport };

export const runCpnPostLoginBootstrap = async (
  userId: string,
  options: { readonly onUnauthorized?: () => void } = {},
): Promise<PostLoginBootstrapResult> => {
  const offline = getOfflineServices();
  const db = await offline.getDatabase();

  const rulesSync = createRulesSyncService({
    store: createSqliteRulesStore(db),
    remote: createHttpRulesRepository(createCpnHttpClientOrNull),
    sha256: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text),
  });

  const termsService = createTermsService({
    store: createSqliteTermsStore(db),
    nowIso: () => new Date().toISOString(),
    generateId: Crypto.randomUUID,
  });

  const transport = createLiveCpnSyncTransport(createCpnHttpClientOrNull);

  const orchestrator = createPostLoginBootstrapService({
    syncRulesOnLogin: rulesSync.syncRulesOnLogin,
    getPendingTerms: termsService.getPendingTerms,
    triggerOutboxSync: async () => {
      await offline.sync({
        transport,
        onUnauthorized: options.onUnauthorized ?? (() => undefined),
      });
    },
  });

  return orchestrator.runAfterLogin(userId);
};

/**
 * Live composition root connecting AppMobile_FVL_CPN to Back_FVL_CPN when
 * EXPO_PUBLIC_CPN_API_HOST is configured, degrading cleanly to offline mode
 * when unset or unreachable.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import axios, { type AxiosInstance } from 'axios';
import * as Crypto from 'expo-crypto';

import { getEnvironment, type Environment } from '../../../core/config/environment';
import { createOpenPgpPayloadCrypto } from '../../../core/crypto/openpgp-payload-crypto';
import {
  DEFAULT_SERVER_PUBLIC_KEY_ARMORED,
  DEFAULT_SERVER_PUBLIC_KEY_ID,
} from '../../../core/crypto/public-key-seed';
import {
  createPostLoginBootstrapService,
  type PostLoginBootstrapResult,
} from '../../authentication/application/post-login-bootstrap';
import { createTermsService } from '../../authentication/application/terms-service';
import { createSqliteTermsStore } from '../../authentication/infrastructure/sqlite-terms-store';
import { getAuthenticatedHttpClient } from '../../authentication/presentation/authenticated-http';
import { createHttpCpnSyncTransport } from '../../offline/infrastructure/http-cpn-sync-transport';
import { getOfflineServices } from '../../offline/infrastructure/offline-services';
import { createRulesSyncService } from '../application/rules-sync-service';
import { createHttpRulesRepository } from './http-rules-repository';
import { createSqliteRulesStore } from './sqlite-rules-store';

export const createCpnHttpClientOrNull = (
  getBaseClient: () => AxiosInstance | null = () => {
    try {
      return getAuthenticatedHttpClient();
    } catch {
      return null;
    }
  },
  readEnv: () => Environment = getEnvironment,
): AxiosInstance | null => {
  try {
    const env = readEnv();
    if (!env.cpnApiBaseUrl) {
      return null;
    }
    const baseClient = getBaseClient();
    const client = axios.create({
      baseURL: env.cpnApiBaseUrl,
      timeout: 15_000,
      headers: baseClient ? { ...baseClient.defaults.headers.common } : undefined,
    });
    return client;
  } catch {
    return null;
  }
};

export const createLiveCpnSyncTransport = (
  getClient: () => AxiosInstance | null = createCpnHttpClientOrNull,
) => {
  const payloadCrypto = createOpenPgpPayloadCrypto([
    {
      kid: DEFAULT_SERVER_PUBLIC_KEY_ID,
      armoredPublicKey: DEFAULT_SERVER_PUBLIC_KEY_ARMORED,
      isPrimary: true,
    },
  ]);
  return createHttpCpnSyncTransport({ getClient, payloadCrypto });
};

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

  const transport = createLiveCpnSyncTransport();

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

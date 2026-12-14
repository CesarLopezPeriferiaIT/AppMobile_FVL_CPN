/**
 * HTTP client adapter that fetches version metadata and clinical rules bundles
 * from the CPN backend after login, degrading cleanly when offline or unset.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { AxiosInstance } from 'axios';

import type {
  RemoteActiveRulesMeta,
  RemoteRulesBundlePayload,
  RemoteRulesRepositoryPort,
} from '../application/rules-ports';

type Envelope<T> = {
  readonly code: number;
  readonly data: T | null;
};

export const createHttpRulesRepository = (
  getClient: () => AxiosInstance | null,
): RemoteRulesRepositoryPort => ({
  fetchActiveVersionMeta: async () => {
    const client = getClient();
    if (!client) {
      return null;
    }
    const response = await client.get<Envelope<RemoteActiveRulesMeta>>(
      '/rules/get-active-version',
      { params: { app: 'CPN' } },
    );
    return response.data?.data ?? null;
  },

  fetchBundle: async (version) => {
    const client = getClient();
    if (!client) {
      return null;
    }
    const response = await client.get<Envelope<RemoteRulesBundlePayload>>('/rules/get-bundle', {
      params: { app: 'CPN', version },
    });
    return response.data?.data ?? null;
  },
});

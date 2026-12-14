/**
 * Unit tests for live CPN backend client wiring and clean offline degradation
 * when EXPO_PUBLIC_CPN_API_HOST is unset.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { loadEnvironment } from '../../../src/core/config/environment';
import {
  createCpnHttpClientOrNull,
  createLiveCpnSyncTransport,
} from '../../../src/features/rules-engine/infrastructure/cpn-backend-services';

describe('cpn-backend-services live wiring', () => {
  it('returns null HTTP client and degrades sync transport cleanly to network when EXPO_PUBLIC_CPN_API_HOST is unset', async () => {
    const readEnv = () =>
      loadEnvironment({
        EXPO_PUBLIC_APP_ENV: 'dev',
        EXPO_PUBLIC_API_HOST: 'http://localhost:3000',
      });

    expect(createCpnHttpClientOrNull(() => null, readEnv)).toBeNull();

    const transport = createLiveCpnSyncTransport(() => null);
    const outcome = await transport.send(
      { method: 'POST', path: '/sync/push-batch', body: { operations: [] } },
      'idem-key-1',
    );
    expect(outcome).toEqual({ kind: 'network' });
  });

  it('creates an Axios client targeting /backend/{env}/v1 when EXPO_PUBLIC_CPN_API_HOST is configured', () => {
    const readEnv = () =>
      loadEnvironment({
        EXPO_PUBLIC_APP_ENV: 'dev',
        EXPO_PUBLIC_API_HOST: 'http://localhost:3000',
        EXPO_PUBLIC_CPN_API_HOST: 'http://localhost:3002',
      });

    const client = createCpnHttpClientOrNull(() => null, readEnv);
    expect(client).not.toBeNull();
    expect(client?.defaults.baseURL).toBe('http://localhost:3002/backend/dev/v1');
  });
});

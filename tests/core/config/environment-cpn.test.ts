/**
 * Unit tests for optional EXPO_PUBLIC_CPN_API_HOST configuration while keeping
 * Back_FVL_Login host validation intact.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { isConfigurationError, loadEnvironment } from '../../../src/core/config/environment';

describe('loadEnvironment with optional CPN backend host', () => {
  it('returns null cpnApiBaseUrl when EXPO_PUBLIC_CPN_API_HOST is omitted', () => {
    const env = loadEnvironment({
      EXPO_PUBLIC_APP_ENV: 'prd',
      EXPO_PUBLIC_API_HOST: 'https://login.fvl.example.org/',
    });
    expect(env.apiBaseUrl).toBe('https://login.fvl.example.org/backend/prd/v1');
    expect(env.cpnApiBaseUrl).toBeUndefined();
  });

  it('builds cpnApiBaseUrl when EXPO_PUBLIC_CPN_API_HOST is valid', () => {
    const env = loadEnvironment({
      EXPO_PUBLIC_APP_ENV: 'qas',
      EXPO_PUBLIC_API_HOST: 'https://login-qas.fvl.example.org',
      EXPO_PUBLIC_CPN_API_HOST: 'https://cpn-qas.fvl.example.org/',
    });
    expect(env.cpnApiBaseUrl).toBe('https://cpn-qas.fvl.example.org/backend/qas/v1');
  });

  it('rejects non-HTTPS EXPO_PUBLIC_CPN_API_HOST outside dev', () => {
    let caught: unknown;
    try {
      loadEnvironment({
        EXPO_PUBLIC_APP_ENV: 'prd',
        EXPO_PUBLIC_API_HOST: 'https://login.fvl.example.org',
        EXPO_PUBLIC_CPN_API_HOST: 'http://cpn-insecure.fvl.example.org',
      });
    } catch (error) {
      caught = error;
    }
    expect(isConfigurationError(caught)).toBe(true);
    if (isConfigurationError(caught)) {
      expect(caught.variable).toBe('EXPO_PUBLIC_CPN_API_HOST');
    }
  });
});

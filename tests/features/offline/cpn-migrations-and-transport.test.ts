/**
 * Unit tests for additive SQLite v2 CPN migration and OpenPGP-encrypted HttpCpnSyncTransport.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { AxiosInstance } from 'axios';

import {
  PAYLOAD_ENCRYPTED_HEADER,
  PAYLOAD_ENVELOPE_VERSION,
  type PayloadCryptoPort,
} from '../../../src/core/crypto/openpgp-payload-crypto';
import { createHttpCpnSyncTransport } from '../../../src/features/offline/infrastructure/http-cpn-sync-transport';
import { OFFLINE_MIGRATIONS } from '../../../src/features/offline/infrastructure/offline-migrations';

describe('CPN SQLite migration v2 and HttpCpnSyncTransport', () => {
  it('defines additive migration v2 preserving v1 outbox', () => {
    expect(OFFLINE_MIGRATIONS.map((m) => m.version)).toEqual([1, 2]);
    expect(OFFLINE_MIGRATIONS[1].name).toBe('create-cpn-core-schema');
    const joined = OFFLINE_MIGRATIONS[1].statements.join('\n');
    expect(joined).toContain('CREATE TABLE mat_contenido_version');
    expect(joined).toContain('CREATE TABLE mat_paciente');
    expect(joined).toContain('CREATE TABLE mat_visita');
    expect(joined).toContain('CREATE TABLE mat_evento');
    expect(joined).toContain('ALTER TABLE outbox ADD COLUMN sync_order');
  });

  it('degrades to network outcome when CPN API client is not configured', async () => {
    const fakeCrypto: PayloadCryptoPort = {
      encryptJsonPayload: jest.fn(),
      loadPublicKeys: jest.fn(),
      getActiveKeyId: () => 'k1',
    };
    const transport = createHttpCpnSyncTransport({
      getClient: () => null,
      payloadCrypto: fakeCrypto,
    });
    const result = await transport.send(
      { method: 'POST', path: '/sync/push-batch', body: { ok: true } },
      'idem-1',
    );
    expect(result).toEqual({ kind: 'network' });
  });

  it('encrypts /sync/push-batch with OpenPGP header and sends idempotency key', async () => {
    const requestMock = jest.fn().mockResolvedValue({ data: { code: 0, data: { receipts: [] } } });
    const fakeClient = { request: requestMock } as unknown as AxiosInstance;
    const fakeCrypto: PayloadCryptoPort = {
      encryptJsonPayload: jest.fn().mockResolvedValue({
        kid: 'fvl-cpn-2026-k1',
        alg: 'OPENPGP_RSA4096_AES256',
        armoredCiphertext: '-----BEGIN PGP MESSAGE-----\nencrypted\n-----END PGP MESSAGE-----',
        cleartextSha256Hex: 'a'.repeat(64),
      }),
      loadPublicKeys: jest.fn(),
      getActiveKeyId: () => 'fvl-cpn-2026-k1',
    };
    const transport = createHttpCpnSyncTransport({
      getClient: () => fakeClient,
      payloadCrypto: fakeCrypto,
    });

    const outcome = await transport.send(
      { method: 'POST', path: '/sync/push-batch', body: { operations: [] } },
      'op-uuid-123',
    );

    expect(outcome.kind).toBe('sent');
    expect(fakeCrypto.encryptJsonPayload).toHaveBeenCalledTimes(1);
    expect(requestMock).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: '/sync/push-batch',
        headers: expect.objectContaining({
          'Idempotency-Key': 'op-uuid-123',
          [PAYLOAD_ENCRYPTED_HEADER]: PAYLOAD_ENVELOPE_VERSION,
        }),
      }),
    );
  });
});

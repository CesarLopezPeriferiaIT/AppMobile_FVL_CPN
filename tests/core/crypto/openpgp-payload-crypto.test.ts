/**
 * Unit and Property-Based Tests (PBT-02 round-trip) for OpenPGP public-key payload encryption.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';
import * as openpgp from 'openpgp';

import { createOpenPgpPayloadCrypto } from '../../../src/core/crypto/openpgp-payload-crypto';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_alg: string, data: string) => {
    const nodeCrypto = require('node:crypto') as typeof import('node:crypto');
    return nodeCrypto.createHash('sha256').update(data, 'utf8').digest('hex');
  },
}));

describe('OpenPgpPayloadCrypto', () => {
  it('rejects private key material on mobile client', () => {
    expect(() =>
      createOpenPgpPayloadCrypto([
        {
          kid: 'bad-key',
          armoredPublicKey: '-----BEGIN PGP PRIVATE KEY BLOCK-----\nfake\n-----END PGP PRIVATE KEY BLOCK-----',
          isPrimary: true,
        },
      ]),
    ).toThrow('PGP_PRIVATE_KEY_FORBIDDEN_ON_MOBILE');
  });

  it('encrypts with the embedded default FVL public key without exposing cleartext', async () => {
    const payloadCrypto = createOpenPgpPayloadCrypto();
    const secretMarker = 'GESTANTE_FICTICIA_SIFILIS_REACTIVA';
    const envelope = await payloadCrypto.encryptJsonPayload(JSON.stringify({ note: secretMarker }));

    expect(envelope.kid).toBe('fvl-cpn-2026-k1');
    expect(envelope.alg).toBe('OPENPGP_RSA4096_AES256');
    expect(envelope.armoredCiphertext).toContain('BEGIN PGP MESSAGE');
    expect(envelope.armoredCiphertext).not.toContain(secretMarker);
    expect(envelope.cleartextSha256Hex).toHaveLength(64);
  });

  it('satisfies PBT-02 round-trip encryption/decryption over arbitrary JSON payloads', async () => {
    const { privateKey, publicKey } = await openpgp.generateKey({
      type: 'ecc',
      curve: 'curve25519Legacy',
      userIDs: [{ name: 'CPN Test', email: 'cpn-test@fvl.example.org' }],
    });
    const decryptedKey = await openpgp.readPrivateKey({ armoredKey: privateKey });
    const payloadCrypto = createOpenPgpPayloadCrypto([
      { kid: 'test-k1', armoredPublicKey: publicKey, isPrimary: true },
    ]);

    await fc.assert(
      fc.asyncProperty(fc.jsonValue(), async (value) => {
        const plainJson = JSON.stringify(value);
        const envelope = await payloadCrypto.encryptJsonPayload(plainJson);
        const message = await openpgp.readMessage({ armoredMessage: envelope.armoredCiphertext });
        const { data } = await openpgp.decrypt({
          message,
          decryptionKeys: decryptedKey,
          format: 'utf8',
        });
        expect(String(data)).toBe(plainJson);
      }),
      { numRuns: 10 },
    );
  });
});

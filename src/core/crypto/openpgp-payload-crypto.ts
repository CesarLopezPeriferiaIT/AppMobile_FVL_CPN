/**
 * Reusable OpenPGP public-key payload encryptor for sensitive CPN sync payloads.
 * Strictly rejects private key material so backend secrets can never reside in the app.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import * as Crypto from 'expo-crypto';
import type * as OpenPgpModule from 'openpgp';

import {
  DEFAULT_SERVER_PUBLIC_KEY_ARMORED,
  DEFAULT_SERVER_PUBLIC_KEY_ID,
} from './public-key-seed';

export const PAYLOAD_ENCRYPTED_HEADER = 'X-Payload-Encrypted';
export const PAYLOAD_ENVELOPE_VERSION = 'openpgp-v1';

export type PublicKeyEntry = {
  readonly kid: string;
  readonly armoredPublicKey: string;
  readonly isPrimary: boolean;
  readonly expiresAt?: string;
};

export type EncryptedPayloadEnvelope = {
  readonly kid: string;
  readonly alg: 'OPENPGP_RSA4096_AES256';
  readonly armoredCiphertext: string;
  readonly cleartextSha256Hex: string;
};

export type PayloadCryptoPort = {
  readonly encryptJsonPayload: (
    plainJson: string,
    recipientKeyId?: string,
  ) => Promise<EncryptedPayloadEnvelope>;
  readonly loadPublicKeys: (keys: readonly PublicKeyEntry[]) => void;
  readonly getActiveKeyId: () => string;
};

const assertPublicKeyOnly = (armored: string): void => {
  if (/BEGIN PGP PRIVATE KEY BLOCK/i.test(armored)) {
    throw new Error('PGP_PRIVATE_KEY_FORBIDDEN_ON_MOBILE');
  }
  if (!/BEGIN PGP PUBLIC KEY BLOCK/i.test(armored)) {
    throw new Error('PGP_INVALID_PUBLIC_KEY_FORMAT');
  }
};

const loadOpenPgp = async (): Promise<typeof OpenPgpModule> => {
  // Evita fallar al arrancar Hermes cuando WebCrypto (crypto.subtle) no está disponible de forma nativa.
  const hasWebCrypto = typeof globalThis.crypto !== 'undefined' && 'subtle' in globalThis.crypto;
  const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);
  if (!hasWebCrypto && !isNode) {
    throw new Error('PGP_WEBCRYPTO_UNAVAILABLE');
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('openpgp') as typeof OpenPgpModule;
};

export const createOpenPgpPayloadCrypto = (
  initialKeys: readonly PublicKeyEntry[] = [
    {
      kid: DEFAULT_SERVER_PUBLIC_KEY_ID,
      armoredPublicKey: DEFAULT_SERVER_PUBLIC_KEY_ARMORED,
      isPrimary: true,
    },
  ],
): PayloadCryptoPort => {
  let keyRing: readonly PublicKeyEntry[] = [];
  const parsedCache = new Map<string, Promise<OpenPgpModule.Key>>();

  const loadPublicKeys = (keys: readonly PublicKeyEntry[]): void => {
    if (keys.length === 0) {
      throw new Error('PGP_EMPTY_KEYRING');
    }
    for (const entry of keys) {
      assertPublicKeyOnly(entry.armoredPublicKey);
    }
    keyRing = [...keys];
    parsedCache.clear();
  };

  loadPublicKeys(initialKeys);

  const resolveEntry = (requestedKid?: string): PublicKeyEntry => {
    const entry = requestedKid
      ? keyRing.find((item) => item.kid === requestedKid)
      : (keyRing.find((item) => item.isPrimary) ?? keyRing[0]);
    if (!entry) {
      throw new Error('PGP_PUBLIC_KEY_NOT_FOUND');
    }
    return entry;
  };

  return {
    loadPublicKeys,
    getActiveKeyId: () => resolveEntry().kid,
    encryptJsonPayload: async (
      plainJson: string,
      recipientKeyId?: string,
    ): Promise<EncryptedPayloadEnvelope> => {
      const openpgp = await loadOpenPgp();
      const entry = resolveEntry(recipientKeyId);
      const cached =
        parsedCache.get(entry.kid) ?? openpgp.readKey({ armoredKey: entry.armoredPublicKey });
      parsedCache.set(entry.kid, cached);

      const encryptionKey = await cached;
      const cleartextSha256Hex = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        plainJson,
      );
      const message = await openpgp.createMessage({ text: plainJson });
      const armoredCiphertext = await openpgp.encrypt({
        message,
        encryptionKeys: encryptionKey,
        format: 'armored',
      });

      return {
        kid: entry.kid,
        alg: 'OPENPGP_RSA4096_AES256',
        armoredCiphertext: String(armoredCiphertext),
        cleartextSha256Hex,
      };
    },
  };
};

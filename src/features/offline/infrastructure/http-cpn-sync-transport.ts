/**
 * HTTP transport for CPN clinical synchronization endpoints using OpenPGP
 * payload encryption and graceful degradation when the CPN API host is unset.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { isAxiosError, type AxiosInstance } from 'axios';

import {
  PAYLOAD_ENCRYPTED_HEADER,
  PAYLOAD_ENVELOPE_VERSION,
  type PayloadCryptoPort,
} from '../../../core/crypto/openpgp-payload-crypto';
import type { OutboxTransport } from '../application/outbox-transport';
import {
  classifyHttpFailure,
  describeFailure,
  IDEMPOTENCY_HEADER,
  type SendOutcome,
} from '../domain/sync-contract';

const ENCRYPTED_PATHS = ['/sync/push-batch', '/sync/resolve-conflict'] as const;

const shouldEncryptPath = (path: string): boolean =>
  ENCRYPTED_PATHS.some((target) => path.endsWith(target));

const messageOf = (data: unknown): string | null =>
  typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string'
    ? data.message
    : null;

const toOutcome = (error: unknown): SendOutcome => {
  if (!isAxiosError(error)) {
    return { kind: 'transient', reason: 'unexpected-error' };
  }
  if (!error.response) {
    return { kind: 'network' };
  }
  const { status, data } = error.response;
  switch (classifyHttpFailure(status)) {
    case 'unauthorized':
      return { kind: 'unauthorized' };
    case 'conflict':
      return { kind: 'conflict', server: data };
    case 'rejected':
      return { kind: 'rejected', reason: describeFailure(status, messageOf(data)) };
    case 'transient':
      return { kind: 'transient', reason: describeFailure(status, null) };
  }
};

export const createHttpCpnSyncTransport = (deps: {
  readonly getClient: () => AxiosInstance | null;
  readonly payloadCrypto: PayloadCryptoPort;
}): OutboxTransport => ({
  send: async (request, idempotencyKey) => {
    const client = deps.getClient();
    // Si el host del microservicio CPN aún no está configurado, se conserva la operación en cola local.
    if (!client) {
      return { kind: 'network' };
    }
    try {
      const encrypt = shouldEncryptPath(request.path);
      const data = encrypt
        ? await deps.payloadCrypto.encryptJsonPayload(JSON.stringify(request.body))
        : request.body;
      const headers: Record<string, string> = {
        [IDEMPOTENCY_HEADER]: idempotencyKey,
        ...(encrypt ? { [PAYLOAD_ENCRYPTED_HEADER]: PAYLOAD_ENVELOPE_VERSION } : {}),
      };
      const response = await client.request({
        method: request.method,
        url: request.path,
        data,
        headers,
      });
      return { kind: 'sent', body: response.data };
    } catch (error) {
      return toOutcome(error);
    }
  },
});

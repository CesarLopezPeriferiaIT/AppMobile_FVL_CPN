/**
 * Live transport to Back_FVL_CPN: OpenPGP envelope with the embedded server
 * public key over the given authenticated CPN client. Without a client (host not
 * configured) every send reports 'network' and the outbox keeps its entries.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { AxiosInstance } from 'axios';

import { createOpenPgpPayloadCrypto } from '../../../core/crypto/openpgp-payload-crypto';
import {
  DEFAULT_SERVER_PUBLIC_KEY_ARMORED,
  DEFAULT_SERVER_PUBLIC_KEY_ID,
} from '../../../core/crypto/public-key-seed';
import type { OutboxTransport } from '../application/outbox-transport';
import { createHttpCpnSyncTransport } from './http-cpn-sync-transport';

export const createLiveCpnSyncTransport = (
  getClient: () => AxiosInstance | null,
): OutboxTransport =>
  createHttpCpnSyncTransport({
    getClient,
    payloadCrypto: createOpenPgpPayloadCrypto([
      {
        kid: DEFAULT_SERVER_PUBLIC_KEY_ID,
        armoredPublicKey: DEFAULT_SERVER_PUBLIC_KEY_ARMORED,
        isPrimary: true,
      },
    ]),
  });

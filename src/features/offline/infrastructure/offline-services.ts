/**
 * Composition root of the offline feature: local database, outbox, sync engine
 * and status channel. It does not know the session: whoever owns it (the
 * authentication feature) passes the transport and the reaction to a
 * definitive 401 on each sync. Nothing is opened at import time.
 *
 * @author Juan David Romero
 * @version 1.0.0
 */

import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';

import { secureStorage } from '../../../core/storage/secure-storage';
import { serverWinsResolver, type ConflictResolver } from '../application/conflict-resolver';
import { enqueueOutbox, type EnqueueOutboxInput } from '../application/enqueue-outbox';
import type { EntitySyncHandler } from '../application/entity-sync-handler';
import {
  createOutboxStatusChannel,
  type OutboxStatusListener,
} from '../application/outbox-status-channel';
import type { OutboxTransport } from '../application/outbox-transport';
import { processCpnOutbox } from '../application/process-cpn-outbox';
import { processOutbox, type OutboxCycleResult } from '../application/process-outbox';
import { EMPTY_OUTBOX_STATUS, type OutboxEntry, type OutboxStatus } from '../domain/outbox-entry';
import { createDatabaseKeyStore, type DatabaseKeyStore } from './database-key-store';
import { ENTITY_SYNC_HANDLERS } from './entity-sync-handlers';
import { expoSqliteDriver } from './expo-sqlite-driver';
import { createLocalDatabase } from './local-database';
import type { Migration } from './migrations';
import { OFFLINE_MIGRATIONS } from './offline-migrations';
import type { SqlDatabase, SqlDriver } from './sql-database';
import { createSqliteOutboxStore } from './sqlite-outbox-store';
import { createSqliteSyncLedger } from './sqlite-sync-ledger';
import { createSyncInstallationId } from './sync-installation-id';

export type OutboxSyncContext = {
  readonly transport: OutboxTransport;
  readonly onUnauthorized: () => void;
};

export type OfflineServices = {
  readonly getDatabase: () => Promise<SqlDatabase>;
  readonly enqueue: (input: EnqueueOutboxInput) => Promise<OutboxEntry>;
  readonly countPending: () => Promise<number>;
  // Cierra la conexión, borra la base y su llave. La próxima operación crea una base vacía.
  readonly clearAll: () => Promise<void>;
  // Un solo ciclo a la vez: una llamada durante otro ciclo recibe el resultado del que está en curso.
  readonly sync: (context: OutboxSyncContext) => Promise<OutboxCycleResult>;
  readonly refreshStatus: () => Promise<OutboxStatus>;
  readonly subscribeStatus: (listener: OutboxStatusListener) => () => void;
  readonly currentStatus: () => OutboxStatus;
};

export type OfflineServicesDeps = {
  readonly driver: SqlDriver;
  readonly keyStore: DatabaseKeyStore;
  readonly handlers: readonly EntitySyncHandler[];
  readonly now: () => number;
  readonly random: () => number;
  readonly newId: () => string;
  readonly resolver?: ConflictResolver;
  readonly migrations?: readonly Migration[];
  /**
   * Contrato por lotes de Back_FVL_CPN (POST /sync/push-batch). Sin él, la cola se envía
   * entrada por entrada con los handlers (motor genérico).
   */
  readonly cpnBatch?: {
    readonly sha256: (text: string) => Promise<string>;
    readonly installationId: () => Promise<string>;
  };
};

export const createOfflineServices = (deps: OfflineServicesDeps): OfflineServices => {
  const { now, random, newId, resolver = serverWinsResolver } = deps;
  const database = createLocalDatabase({
    driver: deps.driver,
    keyStore: deps.keyStore,
    migrations: deps.migrations ?? OFFLINE_MIGRATIONS,
    now,
  });
  const store = createSqliteOutboxStore(database.get);
  const channel = createOutboxStatusChannel();
  let inFlight: Promise<OutboxCycleResult> | null = null;

  const refreshStatus = async (): Promise<OutboxStatus> => {
    const status = { ...(await store.countByStatus()), isSyncing: inFlight !== null };
    channel.publish(status);
    return status;
  };

  const runCycle = async (context: OutboxSyncContext): Promise<OutboxCycleResult> => {
    channel.publish({ ...channel.current(), isSyncing: true });
    try {
      if (deps.cpnBatch) {
        return await processCpnOutbox({
          ...context,
          store,
          ledger: createSqliteSyncLedger(database.get),
          resolver,
          sha256: deps.cpnBatch.sha256,
          installationId: deps.cpnBatch.installationId,
          newId,
          now,
          random,
        })();
      }
      return await processOutbox({
        ...context,
        store,
        handlers: deps.handlers,
        resolver,
        now,
        random,
      })();
    } finally {
      inFlight = null;
      // El indicador es informativo: si el conteo falla, no se oculta el resultado del ciclo.
      await refreshStatus().catch(() => undefined);
    }
  };

  const enqueue = async (input: EnqueueOutboxInput): Promise<OutboxEntry> => {
    const entry = await enqueueOutbox({ store, newId, now })(input);
    await refreshStatus().catch(() => undefined);
    return entry;
  };

  return {
    getDatabase: database.get,
    enqueue,
    countPending: store.count,
    clearAll: async () => {
      await database.clearAll();
      channel.publish(EMPTY_OUTBOX_STATUS);
    },
    sync: (context) => {
      inFlight ??= runCycle(context);
      return inFlight;
    },
    refreshStatus,
    subscribeStatus: channel.subscribe,
    currentStatus: channel.current,
  };
};

const memoize = <T>(build: () => T): (() => T) => {
  let cached: { readonly value: T } | null = null;
  return () => {
    cached ??= { value: build() };
    return cached.value;
  };
};

export const getOfflineServices = memoize(() =>
  createOfflineServices({
    driver: expoSqliteDriver,
    keyStore: createDatabaseKeyStore(secureStorage),
    handlers: ENTITY_SYNC_HANDLERS,
    now: Date.now,
    random: Math.random,
    newId: randomUUID,
    cpnBatch: {
      sha256: (text) => digestStringAsync(CryptoDigestAlgorithm.SHA256, text),
      installationId: createSyncInstallationId(secureStorage, randomUUID),
    },
  }),
);

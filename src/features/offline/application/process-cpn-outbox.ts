/**
 * Batch sync engine for Back_FVL_CPN: reads the outbox in arrival order, turns
 * up to 25 entries into one POST /sync/push-batch and applies the receipt of
 * each operation (applied, duplicate, conflict or rejected). Network errors and
 * a definitive 401 stop the cycle without consuming attempts; temporary server
 * errors retry the whole batch with exponential backoff.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  CPN_MAX_BATCH_SIZE,
  toCpnOperation,
  type CpnLocalRef,
  type CpnMappedOperation,
} from '../domain/cpn-sync-operation';
import type { OutboxEntry } from '../domain/outbox-entry';
import {
  hasExhaustedAttempts,
  RETRY_POLICY,
  retryDelayMs,
  type RetryPolicy,
} from '../domain/retry-policy';
import type { SendOutcome } from '../domain/sync-contract';
import type { ConflictResolver } from './conflict-resolver';
import type { OutboxStore } from './outbox-store';
import type { OutboxTransport } from './outbox-transport';
import type { OutboxCycleResult, OutboxCycleStop } from './process-outbox';

export const CPN_PUSH_BATCH_PATH = '/sync/push-batch';
export const CPN_MAX_BATCHES_PER_CYCLE = 20;

/** Local mirror of the server state of each row (sync_status and row version). */
export type SyncLedger = {
  readonly baseRowVersion: (ref: CpnLocalRef) => Promise<string | null>;
  // Guarda la versión en la referencia principal y marca SYNCED las filas sin cambios pendientes.
  readonly markSynced: (
    refs: readonly CpnLocalRef[],
    rowVersionHex: string | null,
  ) => Promise<void>;
};

export type CpnReceipt = {
  readonly operationId: string;
  readonly status: 'APLICADA' | 'DUPLICADA_IDEMPOTENTE' | 'CONFLICTO' | 'RECHAZADA_VALIDACION';
  readonly resultingRowVersionHex: string | null;
  readonly conflictServerSnapshot?: Readonly<Record<string, unknown>>;
  readonly errorCode?: string;
};

export type ProcessCpnOutboxDeps = {
  readonly store: OutboxStore;
  readonly transport: OutboxTransport;
  readonly ledger: SyncLedger;
  readonly resolver: ConflictResolver;
  readonly onUnauthorized: () => void;
  readonly sha256: (text: string) => Promise<string>;
  readonly installationId: () => Promise<string>;
  readonly newId: () => string;
  readonly now: () => number;
  readonly random: () => number;
  readonly policy?: RetryPolicy;
  readonly batchSize?: number;
  readonly maxBatches?: number;
};

type Prepared = { readonly entry: OutboxEntry; readonly op: CpnMappedOperation };

type Totals = { sent: number; failed: number; discarded: number };

const RECEIPT_STATUSES: readonly string[] = [
  'APLICADA',
  'DUPLICADA_IDEMPOTENTE',
  'CONFLICTO',
  'RECHAZADA_VALIDACION',
];

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads the receipts from `{ data: { receipts } }` (server envelope) or `{ receipts }`. */
export const readReceipts = (body: unknown): readonly CpnReceipt[] => {
  const data = isRecord(body) && isRecord(body.data) ? body.data : body;
  const list = isRecord(data) && Array.isArray(data.receipts) ? data.receipts : [];
  return list.filter(
    (item): item is CpnReceipt =>
      isRecord(item) &&
      typeof item.operationId === 'string' &&
      typeof item.status === 'string' &&
      RECEIPT_STATUSES.includes(item.status),
  );
};

const sendSafely = async (
  transport: OutboxTransport,
  body: unknown,
  key: string,
): Promise<SendOutcome> => {
  try {
    return await transport.send({ method: 'POST', path: CPN_PUSH_BATCH_PATH, body }, key);
  } catch {
    return { kind: 'transient', reason: 'unexpected-error' };
  }
};

export const processCpnOutbox = (deps: ProcessCpnOutboxDeps) => {
  const {
    store,
    transport,
    ledger,
    resolver,
    onUnauthorized,
    sha256,
    now,
    random,
    policy = RETRY_POLICY,
    maxBatches = CPN_MAX_BATCHES_PER_CYCLE,
  } = deps;
  const batchSize = Math.min(deps.batchSize ?? CPN_MAX_BATCH_SIZE, CPN_MAX_BATCH_SIZE);

  const prepare = async (
    entries: readonly OutboxEntry[],
    totals: Totals,
  ): Promise<readonly Prepared[]> => {
    const prepared: Prepared[] = [];
    for (const entry of entries) {
      const op = toCpnOperation(entry);
      if (!op) {
        // Entidad desconocida o payload sin id: no bloquea la cola y queda visible como fallida.
        await store.markFailed(entry.id, 'invalid-payload');
        totals.failed += 1;
      } else {
        prepared.push({ entry, op });
      }
    }
    return prepared;
  };

  const toWire = async ({ entry, op }: Prepared) => {
    const primary = op.localRefs.find((r) => r.primary);
    const base =
      entry.operation !== 'create' && primary ? await ledger.baseRowVersion(primary) : null;
    return {
      operationId: op.operationId,
      syncOrder: op.syncOrder,
      entityType: op.entityType,
      entityId: op.entityId,
      visitId: op.visitId,
      baseRowVersionHex: base,
      payloadSha256Hex: (await sha256(JSON.stringify(op.payload))).toLowerCase(),
      payload: op.payload,
    };
  };

  const retryAll = async (items: readonly Prepared[], reason: string, totals: Totals) => {
    for (const { entry } of items) {
      const attempts = entry.attempts + 1;
      if (hasExhaustedAttempts(attempts, policy)) {
        await store.markFailed(entry.id, `max-attempts: ${reason}`);
        totals.failed += 1;
      } else {
        await store.scheduleRetry(entry.id, {
          attempts,
          nextAttemptAt: now() + retryDelayMs(attempts, random(), policy),
          lastError: reason,
        });
      }
    }
  };

  const applyReceipt = async (item: Prepared, receipt: CpnReceipt | undefined, totals: Totals) => {
    const { entry, op } = item;
    if (!receipt) {
      // El servidor no respondió por esta operación: se reintenta con la misma llave.
      await retryAll([item], 'missing-receipt', totals);
      return;
    }
    switch (receipt.status) {
      case 'APLICADA':
      case 'DUPLICADA_IDEMPOTENTE':
        await store.markSent(entry.id);
        await ledger.markSynced(op.localRefs, receipt.resultingRowVersionHex);
        totals.sent += 1;
        return;
      case 'CONFLICTO': {
        const server = receipt.conflictServerSnapshot ?? null;
        if ((await resolver.resolve({ entry, server })) === 'manual') {
          await store.markFailed(entry.id, 'conflict');
          totals.failed += 1;
          return;
        }
        // Gana el servidor: se descarta el cambio local y se adopta su versión de fila.
        const serverVersion =
          server && typeof server.rowVersionHex === 'string' ? server.rowVersionHex : null;
        await store.markSent(entry.id);
        await ledger.markSynced(op.localRefs, serverVersion);
        totals.discarded += 1;
        return;
      }
      case 'RECHAZADA_VALIDACION':
        await store.markFailed(entry.id, `rejected: ${receipt.errorCode ?? 'VALIDATION'}`);
        totals.failed += 1;
        return;
    }
  };

  const runBatch = async (totals: Totals): Promise<OutboxCycleStop | 'continue'> => {
    const entries = await store.peekDue(now(), batchSize);
    if (entries.length === 0) {
      return 'empty';
    }
    await store.markSending(entries.map((e) => e.id));
    const prepared = await prepare(entries, totals);
    if (prepared.length > 0) {
      const batchId = deps.newId();
      const body = {
        batchId,
        installationId: await deps.installationId(),
        sentAtIso: new Date(now()).toISOString(),
        operations: await Promise.all(prepared.map(toWire)),
      };
      const outcome = await sendSafely(transport, body, batchId);
      switch (outcome.kind) {
        case 'network':
          return 'offline';
        case 'unauthorized':
          onUnauthorized();
          return 'reauth-required';
        case 'transient':
          await retryAll(prepared, outcome.reason, totals);
          return 'retry-later';
        case 'rejected':
        case 'conflict': {
          // El lote completo no pasó la validación del servidor: queda visible para diagnóstico.
          const reason = outcome.kind === 'rejected' ? outcome.reason : 'HTTP 409';
          for (const { entry } of prepared) {
            await store.markFailed(entry.id, `batch-rejected: ${reason}`);
            totals.failed += 1;
          }
          break;
        }
        case 'sent': {
          const receipts = new Map(readReceipts(outcome.body).map((r) => [r.operationId, r]));
          for (const item of prepared) {
            await applyReceipt(item, receipts.get(item.op.operationId), totals);
          }
          break;
        }
      }
    }
    return entries.length < batchSize ? 'empty' : 'continue';
  };

  return async (): Promise<OutboxCycleResult> => {
    await store.releaseSending();
    const totals: Totals = { sent: 0, failed: 0, discarded: 0 };
    let stoppedBy: OutboxCycleStop = 'batch-limit';
    try {
      for (let i = 0; i < maxBatches; i += 1) {
        const result = await runBatch(totals);
        if (result !== 'continue') {
          stoppedBy = result;
          break;
        }
      }
      return { ...totals, stoppedBy };
    } finally {
      // Lo que no alcanzó a enviarse vuelve a 'pending' sin consumir intentos.
      await store.releaseSending();
    }
  };
};

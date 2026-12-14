/**
 * CPN batch sync over a real in-memory SQLite: entity mapping, batches of 25,
 * receipts per operation, row versions and sync_status of the local rows.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { createHash } from 'node:crypto';

import { readReceipts } from '../../../../src/features/offline/application/process-cpn-outbox';
import type { OutboxRequest } from '../../../../src/features/offline/application/entity-sync-handler';
import { toCpnOperation } from '../../../../src/features/offline/domain/cpn-sync-operation';
import type { OutboxEntry } from '../../../../src/features/offline/domain/outbox-entry';
import type { SendOutcome } from '../../../../src/features/offline/domain/sync-contract';
import { createDatabaseKeyStore } from '../../../../src/features/offline/infrastructure/database-key-store';
import { createOfflineServices } from '../../../../src/features/offline/infrastructure/offline-services';
import { createSqlitePatientRepository } from '../../../../src/features/patients/infrastructure/sqlite-patient-repository';
import { createFakeSecureStorage } from '../../../support/fakes';
import {
  createRecordingTransport,
  sequentialBytes,
  sequentialIds,
} from '../../../support/offline-fakes';
import { createSqliteDouble } from '../../../support/sqlite-double';

type WireOperation = {
  readonly operationId: string;
  readonly syncOrder: number;
  readonly entityType: string;
  readonly entityId: string;
  readonly visitId: string | null;
  readonly baseRowVersionHex: string | null;
  readonly payloadSha256Hex: string;
  readonly payload: Record<string, unknown>;
};
type WireBatch = {
  readonly batchId: string;
  readonly installationId: string;
  readonly operations: readonly WireOperation[];
};

const sha256 = async (text: string): Promise<string> =>
  createHash('sha256').update(text).digest('hex');

const applied = (ops: readonly WireOperation[], rv: string | null = null): SendOutcome => ({
  kind: 'sent',
  body: {
    message: 'Sync batch processed',
    data: {
      receipts: ops.map((op) => ({
        operationId: op.operationId,
        entityId: op.entityId,
        status: 'APLICADA',
        resultingRowVersionHex: rv,
        serverReceivedAtIso: '2026-12-14T00:00:00.000Z',
      })),
    },
  },
});

const batchOf = (request: OutboxRequest): WireBatch => request.body as WireBatch;

const setup = (respond: (batch: WireBatch, index: number) => SendOutcome) => {
  const double = createSqliteDouble();
  const storage = createFakeSecureStorage();
  const clock = { now: Date.now() + 60_000 };
  const onUnauthorized = jest.fn();
  const recording = createRecordingTransport((call, index) =>
    respond(batchOf(call.request), index),
  );
  const offline = createOfflineServices({
    driver: double,
    keyStore: createDatabaseKeyStore(storage, sequentialBytes()),
    handlers: [],
    now: () => clock.now,
    random: () => 0.5,
    newId: sequentialIds(),
    cpnBatch: { sha256, installationId: async () => 'installation-1' },
  });
  const run = () => offline.sync({ transport: recording.transport, onUnauthorized });
  const db = () => offline.getDatabase();
  const addPatient = async (n: number) => {
    const repo = createSqlitePatientRepository(await db());
    await repo.createPatientBundleAtomic({
      patient: {
        id: `pac-${n}`,
        codigoCorto: `CPN-00000${n}`,
        nacimientoFecha: '1998-04-10',
        municipioCodigo: '76001',
        creadoEn: '2026-12-14T10:00:00.000Z',
        syncStatus: 'PENDING',
      } as never,
      pregnancyId: `ges-${n}`,
      episodeId: `epi-${n}`,
      userId: 'user-1',
      operationId: `op-pac-${n}`,
    });
  };
  const row = async (table: string, id: string) =>
    (await db()).first<{ sync_status: string; base_rowversion?: string | null }>(
      `SELECT * FROM ${table} WHERE id = ?`,
      [id],
    );
  const outbox = async () =>
    (await db()).all<{ id: string; status: string; attempts: number; last_error: string | null }>(
      'SELECT id, status, attempts, last_error FROM outbox ORDER BY seq',
    );
  return { offline, recording, run, addPatient, row, outbox, onUnauthorized, clock };
};

describe('toCpnOperation (contrato de Back_FVL_CPN)', () => {
  const entry = (entity: string, payload: unknown, syncOrder?: number): OutboxEntry => ({
    id: 'op-1',
    entity,
    operation: 'create',
    payload,
    idempotencyKey: 'k',
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: 1,
    nextAttemptAt: 1,
    ...(syncOrder ? { syncOrder } : {}),
  });

  it('sends visits pinned to the old local seed with the version ids the server registered', () => {
    const event = toCpnOperation(
      entry('mat_evento', {
        eventId: 'ev-1',
        visitId: 'vis-1',
        screenId: 'P01',
        parametroVersionId: 'param-seed-v1.0.0',
        contenidoVersionId: 'rules-seed-v1.0.0',
      }),
    );
    expect(event?.payload).toMatchObject({
      parametroVersionId: '00000000-0000-4000-8000-000000000002',
      contenidoVersionId: '00000000-0000-4000-8000-00000000c100',
      pantalla: 'P01',
    });
    const synced = toCpnOperation(
      entry('mat_visita', { visitId: 'vis-2', parametroVersionId: 'pv-servidor' }),
    );
    expect(synced?.payload).toMatchObject({ parametroVersionId: 'pv-servidor' });
    const closing = toCpnOperation(entry('mat_visita', { visitId: 'vis-2', finEn: '2026-12-14' }));
    expect(closing?.payload).toEqual({ visitId: 'vis-2', finEn: '2026-12-14' });
  });

  it('maps local entity names to the server enum with their ids', () => {
    expect(toCpnOperation(entry('mat_visita', { visitId: 'v-1' }))).toMatchObject({
      entityType: 'VISITA',
      entityId: 'v-1',
      visitId: 'v-1',
      syncOrder: 2,
    });
    expect(
      toCpnOperation(entry('mat_evento', { eventId: 'e-1', visitId: 'v-1', screenId: 'P08' })),
    ).toMatchObject({
      entityType: 'EVENTO_CLINICO',
      entityId: 'e-1',
      visitId: 'v-1',
      payload: expect.objectContaining({ pantalla: 'P08' }),
    });
    expect(toCpnOperation(entry('mat_alerta', { alertId: 'a-1' }))?.entityType).toBe(
      'ALERTA_GESTION',
    );
    expect(toCpnOperation(entry('mat_desenlace', { outcomeId: 'd-1' }))?.entityType).toBe(
      'DESENLACE',
    );
    expect(toCpnOperation(entry('mat_cpn_sivigila', { sivigilaId: 's-1' }))?.entityType).toBe(
      'SIVIGILA',
    );
    expect(toCpnOperation(entry('TERMINO_ACEPTACION', { usuarioId: 'u' }))).toMatchObject({
      entityType: 'TERMINO_ACEPTACION',
      entityId: 'op-1',
    });
  });

  it('flattens the patient fields the server reads and keeps the stored sync order', () => {
    const op = toCpnOperation(
      entry(
        'PACIENTE',
        {
          patient: { id: 'p-1', nacimientoFecha: '1998-04-10', municipioCodigo: '76001' },
          pregnancyId: 'g-1',
          episodeId: 'e-1',
        },
        1,
      ),
    );
    expect(op).toMatchObject({
      entityType: 'PACIENTE',
      entityId: 'p-1',
      syncOrder: 1,
      payload: { nacimientoFecha: '1998-04-10', municipioCodigo: '76001', gestacionId: 'g-1' },
    });
    expect(op?.localRefs.map((r) => r.table)).toEqual([
      'mat_paciente',
      'mat_gestacion',
      'mat_episodio',
    ]);
  });

  it('returns null for an unknown entity or a payload without its id', () => {
    expect(toCpnOperation(entry('note', { n: 1 }))).toBeNull();
    expect(toCpnOperation(entry('mat_visita', { otra: 1 }))).toBeNull();
    expect(toCpnOperation(entry('PACIENTE', null))).toBeNull();
  });

  it('reads receipts from the server envelope and ignores unknown statuses', () => {
    expect(
      readReceipts({
        data: {
          receipts: [
            { operationId: 'a', status: 'APLICADA', resultingRowVersionHex: null },
            { operationId: 'b', status: 'OTRO' },
          ],
        },
      }).map((r) => r.operationId),
    ).toEqual(['a']);
    expect(readReceipts(null)).toEqual([]);
  });
});

describe('processCpnOutbox (POST /sync/push-batch)', () => {
  it('sends the patient as one operation of a batch and marks the local rows SYNCED', async () => {
    const s = setup((batch) => applied(batch.operations, '00000000000007D1'));
    await s.addPatient(1);

    expect(await s.run()).toMatchObject({ sent: 1, failed: 0, stoppedBy: 'empty' });

    const [call] = s.recording.calls;
    expect(call?.request).toMatchObject({ method: 'POST', path: '/sync/push-batch' });
    const batch = batchOf(call!.request);
    expect(call?.idempotencyKey).toBe(batch.batchId);
    expect(batch.installationId).toBe('installation-1');
    const [op] = batch.operations;
    expect(op).toMatchObject({
      operationId: 'op-pac-1',
      syncOrder: 1,
      entityType: 'PACIENTE',
      entityId: 'pac-1',
      baseRowVersionHex: null,
      payload: expect.objectContaining({ nacimientoFecha: '1998-04-10', municipioCodigo: '76001' }),
    });
    expect(op?.payloadSha256Hex).toBe(await sha256(JSON.stringify(op?.payload)));
    expect(op?.payloadSha256Hex).toMatch(/^[0-9a-f]{64}$/);

    expect(await s.outbox()).toEqual([]);
    expect(await s.row('mat_paciente', 'pac-1')).toMatchObject({
      sync_status: 'SYNCED',
      base_rowversion: '00000000000007D1',
    });
    expect((await s.row('mat_gestacion', 'ges-1'))?.sync_status).toBe('SYNCED');
    expect((await s.row('mat_episodio', 'epi-1'))?.sync_status).toBe('SYNCED');
  });

  it('splits the queue into batches of at most 25 operations', async () => {
    const s = setup((batch) => applied(batch.operations));
    for (let i = 0; i < 30; i += 1) {
      await s.offline.enqueue({
        entity: 'mat_alerta',
        operation: 'update',
        payload: { alertId: `alert-${i}`, resolucion: 'GESTIONADA' },
      });
    }
    expect(await s.run()).toMatchObject({ sent: 30, stoppedBy: 'empty' });
    expect(s.recording.calls.map((c) => batchOf(c.request).operations.length)).toEqual([25, 5]);
  });

  it('sends the stored row version as base of an update', async () => {
    const s = setup((batch) => applied(batch.operations, 'AA01'));
    await s.addPatient(1);
    await s.run();
    await s.offline.enqueue({
      entity: 'PACIENTE',
      operation: 'update',
      payload: {
        patient: { id: 'pac-1', nacimientoFecha: '1998-04-11', municipioCodigo: '76001' },
      },
    });
    await s.run();
    expect(batchOf(s.recording.calls[1]!.request).operations[0]?.baseRowVersionHex).toBe('AA01');
  });

  it('applies each receipt: duplicate is sent, rejected stays failed with its code', async () => {
    const s = setup((batch) => ({
      kind: 'sent',
      body: {
        data: {
          receipts: batch.operations.map((op, i) => ({
            operationId: op.operationId,
            status: i === 0 ? 'DUPLICADA_IDEMPOTENTE' : 'RECHAZADA_VALIDACION',
            resultingRowVersionHex: null,
            errorCode: i === 0 ? undefined : 'FORBIDDEN_MODULE',
          })),
        },
      },
    }));
    await s.offline.enqueue({
      entity: 'mat_alerta',
      operation: 'update',
      payload: { alertId: 'a' },
    });
    await s.offline.enqueue({
      entity: 'mat_alerta',
      operation: 'update',
      payload: { alertId: 'b' },
    });

    expect(await s.run()).toMatchObject({ sent: 1, failed: 1 });
    expect(await s.outbox()).toEqual([
      expect.objectContaining({ status: 'failed', last_error: 'rejected: FORBIDDEN_MODULE' }),
    ]);
  });

  it('lets the server win on a conflict and adopts its row version', async () => {
    const s = setup((batch) => ({
      kind: 'sent',
      body: {
        data: {
          receipts: batch.operations.map((op) => ({
            operationId: op.operationId,
            status: 'CONFLICTO',
            resultingRowVersionHex: null,
            conflictServerSnapshot: { rowVersionHex: 'BB02' },
          })),
        },
      },
    }));
    await s.addPatient(1);
    expect(await s.run()).toMatchObject({ discarded: 1 });
    expect(await s.row('mat_paciente', 'pac-1')).toMatchObject({
      sync_status: 'SYNCED',
      base_rowversion: 'BB02',
    });
  });

  it('keeps a row PENDING while another queued change still mentions it', async () => {
    const s = setup((batch) => ({
      kind: 'sent',
      body: {
        data: {
          // El servidor solo confirma la gestante; el desenlace queda para el siguiente ciclo.
          receipts: batch.operations
            .filter((op) => op.entityType === 'PACIENTE')
            .map((op) => ({ operationId: op.operationId, status: 'APLICADA' })),
        },
      },
    }));
    await s.addPatient(1);
    await s.offline.enqueue({
      entity: 'mat_desenlace',
      operation: 'create',
      payload: { outcomeId: 'out-1', episodeId: 'epi-1', codigo: 'PARTO' },
    });

    expect(await s.run()).toMatchObject({ sent: 1 });
    expect((await s.row('mat_paciente', 'pac-1'))?.sync_status).toBe('SYNCED');
    expect((await s.row('mat_episodio', 'epi-1'))?.sync_status).toBe('PENDING');
    expect(await s.outbox()).toEqual([
      expect.objectContaining({ status: 'pending', attempts: 1, last_error: 'missing-receipt' }),
    ]);
  });

  it('fails an unknown entity without sending it and without blocking the queue', async () => {
    const s = setup((batch) => applied(batch.operations));
    await s.offline.enqueue({ entity: 'note', operation: 'create', payload: { n: 1 } });
    await s.addPatient(1);
    expect(await s.run()).toMatchObject({ sent: 1, failed: 1 });
    expect(s.recording.calls).toHaveLength(1);
    expect(batchOf(s.recording.calls[0]!.request).operations).toHaveLength(1);
    expect(await s.outbox()).toEqual([
      expect.objectContaining({ status: 'failed', last_error: 'invalid-payload' }),
    ]);
  });

  it('keeps everything pending without network, asks to sign in again on 401 and retries on 5xx', async () => {
    const outcomes: SendOutcome[] = [
      { kind: 'network' },
      { kind: 'unauthorized' },
      { kind: 'transient', reason: 'HTTP 503' },
    ];
    const s = setup((_batch, index) => outcomes[index]!);
    await s.addPatient(1);

    expect((await s.run()).stoppedBy).toBe('offline');
    expect(await s.outbox()).toEqual([expect.objectContaining({ status: 'pending', attempts: 0 })]);

    expect((await s.run()).stoppedBy).toBe('reauth-required');
    expect(s.onUnauthorized).toHaveBeenCalledTimes(1);

    expect((await s.run()).stoppedBy).toBe('retry-later');
    expect(await s.outbox()).toEqual([
      expect.objectContaining({ status: 'pending', attempts: 1, last_error: 'HTTP 503' }),
    ]);
    expect((await s.row('mat_paciente', 'pac-1'))?.sync_status).toBe('PENDING');
  });
});

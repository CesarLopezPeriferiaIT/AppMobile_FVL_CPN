/**
 * Translation of a local outbox entry into one operation of the Back_FVL_CPN
 * contract (POST /sync/push-batch): server entity type, entity id, sync order
 * and payload. Pure: hashing, row versions and sending live elsewhere.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { OutboxEntry } from './outbox-entry';
import { toServerVersionId } from '../../rules-engine/domain/seed-version-ids';

export const CPN_SYNC_ENTITY_TYPES = [
  'PACIENTE',
  'GESTACION',
  'EPISODIO',
  'VISITA',
  'ESTADO_VISITA',
  'EVENTO_CLINICO',
  'ALERTA_GESTION',
  'DESENLACE',
  'SIVIGILA',
  'TERMINO_ACEPTACION',
] as const;

export type CpnSyncEntityType = (typeof CPN_SYNC_ENTITY_TYPES)[number];

export type CpnSyncOrder = 1 | 2 | 3 | 4 | 5;

/** Máximo de operaciones por lote que acepta el servidor. */
export const CPN_MAX_BATCH_SIZE = 25;

/** Local tables whose `sync_status` / `base_rowversion` reflect the server state. */
export const CPN_LOCAL_TABLES = [
  'mat_paciente',
  'mat_gestacion',
  'mat_episodio',
  'mat_visita',
  'mat_evento',
] as const;

export type CpnLocalTable = (typeof CPN_LOCAL_TABLES)[number];

export type CpnLocalRef = {
  readonly table: CpnLocalTable;
  readonly id: string;
  /** Recibe la versión de fila que devuelve el servidor (solo la entidad principal). */
  readonly primary: boolean;
};

export type CpnMappedOperation = {
  readonly operationId: string;
  readonly syncOrder: CpnSyncOrder;
  readonly entityType: CpnSyncEntityType;
  readonly entityId: string;
  readonly visitId: string | null;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly localRefs: readonly CpnLocalRef[];
};

/**
 * Outbox entity names that keep each local table pending. A row is marked as
 * synchronized only when no entry of these entities still mentions its id.
 */
export const CPN_TABLE_OWNERS: Readonly<Record<CpnLocalTable, readonly string[]>> = {
  mat_paciente: ['PACIENTE'],
  mat_gestacion: ['PACIENTE', 'mat_desenlace'],
  mat_episodio: ['PACIENTE', 'mat_desenlace'],
  mat_visita: ['mat_visita'],
  mat_evento: ['mat_evento'],
};

type Rec = Readonly<Record<string, unknown>>;

/** Visits pinned to the old local seed ids travel with the ids the server registered. */
const withServerVersionIds = (payload: Rec): Rec =>
  'parametroVersionId' in payload || 'contenidoVersionId' in payload
    ? {
        ...payload,
        ...('parametroVersionId' in payload
          ? { parametroVersionId: toServerVersionId(payload.parametroVersionId) }
          : {}),
        ...('contenidoVersionId' in payload
          ? { contenidoVersionId: toServerVersionId(payload.contenidoVersionId) }
          : {}),
      }
    : payload;

const isRecord = (value: unknown): value is Rec =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

const isSyncOrder = (value: unknown): value is CpnSyncOrder =>
  value === 1 || value === 2 || value === 3 || value === 4 || value === 5;

type Draft = Omit<CpnMappedOperation, 'operationId' | 'syncOrder'> & {
  readonly defaultOrder: CpnSyncOrder;
};

const ref = (table: CpnLocalTable, id: string | null, primary = false): CpnLocalRef[] =>
  id ? [{ table, id, primary }] : [];

const mapPatient = (payload: Rec): Draft | null => {
  const patient = isRecord(payload.patient) ? payload.patient : null;
  const id = text(patient?.id);
  if (!patient || !id) {
    return null;
  }
  const pregnancyId = text(payload.pregnancyId);
  const episodeId = text(payload.episodeId);
  return {
    entityType: 'PACIENTE',
    entityId: id,
    visitId: null,
    defaultOrder: 1,
    // El servidor lee los campos de la gestante en la raíz del payload.
    payload: {
      nacimientoFecha: patient.nacimientoFecha ?? null,
      municipioCodigo: patient.municipioCodigo ?? null,
      codigoCorto: patient.codigoCorto ?? null,
      creadoEn: patient.creadoEn ?? null,
      gestacionId: pregnancyId,
      episodioId: episodeId,
    },
    localRefs: [
      ...ref('mat_paciente', id, true),
      ...ref('mat_gestacion', pregnancyId),
      ...ref('mat_episodio', episodeId),
    ],
  };
};

const mapByKey = (
  payload: Rec,
  key: string,
  entityType: CpnSyncEntityType,
  defaultOrder: CpnSyncOrder,
  extra: (id: string) => Partial<Pick<Draft, 'visitId' | 'payload' | 'localRefs'>> = () => ({}),
): Draft | null => {
  const id = text(payload[key]);
  if (!id) {
    return null;
  }
  return {
    entityType,
    entityId: id,
    visitId: null,
    defaultOrder,
    payload,
    localRefs: [],
    ...extra(id),
  };
};

const draftFor = (entry: OutboxEntry): Draft | null => {
  const payload = isRecord(entry.payload) ? entry.payload : null;
  if (!payload) {
    return null;
  }
  switch (entry.entity) {
    case 'PACIENTE':
      return mapPatient(payload);
    case 'mat_visita':
    case 'VISITA':
      return mapByKey(payload, 'visitId', 'VISITA', 2, (id) => ({
        visitId: id,
        payload: withServerVersionIds(payload),
        localRefs: ref('mat_visita', id, true),
      }));
    case 'mat_evento':
    case 'EVENTO_CLINICO':
      return mapByKey(payload, 'eventId', 'EVENTO_CLINICO', 3, (id) => ({
        visitId: text(payload.visitId),
        // El servidor decide el módulo (permisos) por la pantalla del evento.
        payload: {
          ...withServerVersionIds(payload),
          pantalla: payload.screenId ?? payload.pantalla ?? null,
        },
        localRefs: ref('mat_evento', id, true),
      }));
    case 'mat_alerta':
    case 'ALERTA_GESTION':
      return mapByKey(payload, 'alertId', 'ALERTA_GESTION', 4);
    case 'mat_desenlace':
    case 'DESENLACE':
      return mapByKey(payload, 'outcomeId', 'DESENLACE', 5, () => ({
        localRefs: ref('mat_episodio', text(payload.episodeId)),
      }));
    case 'mat_cpn_sivigila':
    case 'SIVIGILA':
      return mapByKey(payload, 'sivigilaId', 'SIVIGILA', 4);
    case 'TERMINO_ACEPTACION':
      // La aceptación no tiene id propio en el payload: la entrada de la cola lo identifica.
      return {
        entityType: 'TERMINO_ACEPTACION',
        entityId: entry.id,
        visitId: null,
        defaultOrder: 1,
        payload,
        localRefs: [],
      };
    default:
      return null;
  }
};

/** Null when the entity is unknown or the stored payload lacks its id. */
export const toCpnOperation = (entry: OutboxEntry): CpnMappedOperation | null => {
  const draft = draftFor(entry);
  if (!draft) {
    return null;
  }
  const { defaultOrder, ...rest } = draft;
  return {
    ...rest,
    operationId: entry.id,
    syncOrder: isSyncOrder(entry.syncOrder) ? entry.syncOrder : defaultOrder,
  };
};

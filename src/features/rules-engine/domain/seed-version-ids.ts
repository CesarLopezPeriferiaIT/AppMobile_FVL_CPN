/**
 * Version ids of the rules embedded in the app. They are the ids that
 * Back_FVL_CPN publishes for the same rules (reglas_cpn v1.1.0) and that are
 * registered in dbo.mat_parametro_version, so clinical events evaluated with
 * the embedded seed can be stored on the server with their parameter version.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export const SEED_PARAMETER_VERSION_ID = '00000000-0000-4000-8000-000000000002';
export const SEED_CONTENT_VERSION_ID = '00000000-0000-4000-8000-00000000c100';

/** Local-only ids used by earlier builds; visits pinned to them are sent with the ids above. */
export const LEGACY_SEED_VERSION_IDS: Readonly<Record<string, string>> = {
  'param-seed-v1.0.0': SEED_PARAMETER_VERSION_ID,
  'rules-seed-v1.0.0': SEED_CONTENT_VERSION_ID,
};

/** Returns the id the server knows for a version id stored on the device. */
export const toServerVersionId = (id: unknown): unknown =>
  typeof id === 'string' ? (LEGACY_SEED_VERSION_IDS[id] ?? id) : id;

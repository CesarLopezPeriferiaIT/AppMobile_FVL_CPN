/**
 * Ports and domain types for storing, downloading, and validating versioned
 * CPN clinical rules bundles in encrypted SQLite.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { ConjuntoReglas } from '../domain/engine/tipos';

export type StoredRulesBundle = {
  readonly contenidoVersionId: string;
  readonly parametroVersionId: string;
  readonly version: string;
  readonly huellaSha256: string;
  readonly publicadoEn: string;
  readonly reglas: ConjuntoReglas;
};

export type RemoteActiveRulesMeta = {
  readonly contenidoVersionId: string;
  readonly rulesVersion: string;
  readonly publishedAt: string;
  readonly sha256Hex: string;
  readonly allowsEmergencyMode: boolean;
  readonly parametroVersion: {
    readonly id: string;
    readonly version: string;
    readonly effectiveFrom: string | null;
    readonly sha256Hex: string;
  };
};

export type RemoteRulesBundlePayload = {
  readonly meta: RemoteActiveRulesMeta;
  readonly manifiestoJson: string;
  readonly parametros: readonly {
    readonly codigo: string;
    readonly numero: number | null;
    readonly texto: string | null;
    readonly unidad: string | null;
    readonly referencia: string;
  }[];
  readonly municipiosEndemia: readonly {
    readonly municipioCodigo: string;
    readonly condicion: 'CHAGAS' | 'MALARIA' | 'GEOHELMINTIASIS';
    readonly endemico: boolean;
    readonly referencia: string;
  }[];
};

export type RulesStorePort = {
  readonly getActiveBundle: () => Promise<StoredRulesBundle | null>;
  readonly getBundleByVersionId: (contenidoVersionId: string) => Promise<StoredRulesBundle | null>;
  readonly hasOpenVisit: () => Promise<boolean>;
  readonly saveBundleAtomic: (
    payload: RemoteRulesBundlePayload,
    activateImmediately: boolean,
  ) => Promise<void>;
};

export type RemoteRulesRepositoryPort = {
  readonly fetchActiveVersionMeta: () => Promise<RemoteActiveRulesMeta | null>;
  readonly fetchBundle: (version: string) => Promise<RemoteRulesBundlePayload | null>;
};

export type Sha256Hasher = (content: string) => Promise<string>;

/**
 * Registry of the local database schema. Features append their own versions at
 * the end; existing versions are never edited once released.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { Migration } from './migrations';

export const OFFLINE_MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'create-outbox',
    statements: [
      // `seq` da el orden de llegada: el reloj del teléfono puede cambiar y desordenaría los envíos.
      `CREATE TABLE outbox (
        seq INTEGER PRIMARY KEY,
        id TEXT NOT NULL UNIQUE,
        entity TEXT NOT NULL,
        operation TEXT NOT NULL CHECK (operation IN ('create', 'update', 'delete')),
        payload TEXT NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL CHECK (status IN ('pending', 'sending', 'failed')),
        attempts INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        created_at INTEGER NOT NULL,
        next_attempt_at INTEGER NOT NULL
      )`,
      // Sirve a la lectura del lote (status = 'pending' ORDER BY seq) y a los conteos por estado.
      'CREATE INDEX outbox_status_seq ON outbox (status, seq)',
    ],
  },
  {
    version: 2,
    name: 'create-cpn-core-schema',
    statements: [
      // Versionamiento de parámetros clínicos, endemia DANE y paquete JSON del motor de reglas.
      `CREATE TABLE mat_parametro_version (
        id TEXT PRIMARY KEY,
        app TEXT NOT NULL CHECK (app = 'CPN'),
        version TEXT NOT NULL UNIQUE,
        vigente_desde TEXT,
        huella_sha256 TEXT NOT NULL,
        fuente TEXT NOT NULL
      )`,
      `CREATE TABLE mat_parametro_valor (
        version_id TEXT NOT NULL REFERENCES mat_parametro_version(id),
        codigo TEXT NOT NULL,
        numero REAL,
        texto TEXT,
        unidad TEXT,
        referencia TEXT NOT NULL,
        PRIMARY KEY (version_id, codigo)
      )`,
      `CREATE TABLE mat_municipio_endemia (
        version_id TEXT NOT NULL REFERENCES mat_parametro_version(id),
        municipio_codigo TEXT NOT NULL,
        condicion TEXT NOT NULL CHECK (condicion IN ('CHAGAS', 'MALARIA', 'GEOHELMINTIASIS')),
        endemico INTEGER NOT NULL CHECK (endemico IN (0, 1)),
        referencia TEXT NOT NULL,
        PRIMARY KEY (version_id, municipio_codigo, condicion)
      )`,
      `CREATE TABLE mat_contenido_version (
        id TEXT PRIMARY KEY,
        app TEXT NOT NULL CHECK (app = 'CPN'),
        modulo TEXT NOT NULL,
        version TEXT NOT NULL,
        formato TEXT NOT NULL CHECK (formato IN ('JSON', 'PDF', 'IMAGEN', 'TEXTO')),
        manifiesto_json TEXT NOT NULL,
        huella_sha256 TEXT NOT NULL,
        permite_emergencia INTEGER NOT NULL DEFAULT 1 CHECK (permite_emergencia IN (0, 1)),
        publicado_en TEXT NOT NULL,
        parametro_version_id TEXT NOT NULL REFERENCES mat_parametro_version(id),
        es_activa INTEGER NOT NULL DEFAULT 0 CHECK (es_activa IN (0, 1)),
        UNIQUE (app, modulo, version)
      )`,
      // Términos versionados y matriz local de permisos RBAC por rol.
      `CREATE TABLE mat_termino_version (
        id TEXT PRIMARY KEY,
        version TEXT NOT NULL UNIQUE,
        vigente_desde TEXT NOT NULL,
        documento_uri TEXT NOT NULL,
        huella_sha256 TEXT NOT NULL
      )`,
      `CREATE TABLE mat_termino_aceptacion (
        usuario_id TEXT NOT NULL,
        termino_version_id TEXT NOT NULL REFERENCES mat_termino_version(id),
        aceptado_en TEXT NOT NULL,
        PRIMARY KEY (usuario_id, termino_version_id)
      )`,
      `CREATE TABLE mat_permiso_rol (
        rol_codigo INTEGER NOT NULL,
        app TEXT NOT NULL CHECK (app = 'CPN'),
        modulo TEXT NOT NULL,
        accion TEXT NOT NULL,
        PRIMARY KEY (rol_codigo, app, modulo, accion)
      )`,
      // Entidades raíz de atención prenatal seudonimizadas (sin PII directa).
      `CREATE TABLE mat_paciente (
        id TEXT PRIMARY KEY,
        codigo_corto TEXT NOT NULL,
        nacimiento_fecha TEXT NOT NULL,
        municipio_codigo TEXT,
        creado_en TEXT NOT NULL,
        base_rowversion TEXT,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )`,
      `CREATE TABLE mat_gestacion (
        id TEXT PRIMARY KEY,
        paciente_id TEXT NOT NULL REFERENCES mat_paciente(id),
        abierta_en TEXT NOT NULL,
        cerrada_en TEXT,
        base_rowversion TEXT,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )`,
      'CREATE UNIQUE INDEX ux_local_gestacion_abierta ON mat_gestacion (paciente_id) WHERE cerrada_en IS NULL',
      `CREATE TABLE mat_episodio (
        id TEXT PRIMARY KEY,
        app TEXT NOT NULL DEFAULT 'CPN' CHECK (app = 'CPN'),
        paciente_id TEXT NOT NULL REFERENCES mat_paciente(id),
        gestacion_id TEXT NOT NULL REFERENCES mat_gestacion(id),
        usuario_id TEXT NOT NULL,
        abierto_en TEXT NOT NULL,
        cerrado_en TEXT,
        base_rowversion TEXT,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )`,
      `CREATE UNIQUE INDEX ux_local_episodio_cpn ON mat_episodio (gestacion_id) WHERE app = 'CPN'`,
      `CREATE TABLE mat_visita (
        id TEXT PRIMARY KEY,
        episodio_id TEXT NOT NULL REFERENCES mat_episodio(id),
        app TEXT NOT NULL DEFAULT 'CPN' CHECK (app = 'CPN'),
        usuario_id TEXT NOT NULL,
        inicio_en TEXT NOT NULL,
        fin_en TEXT,
        paso_actual TEXT NOT NULL DEFAULT 'P01',
        parametro_version_fijada_id TEXT NOT NULL REFERENCES mat_parametro_version(id),
        contenido_version_fijada_id TEXT NOT NULL REFERENCES mat_contenido_version(id),
        estado_sesion_json TEXT NOT NULL DEFAULT '{}',
        base_rowversion TEXT,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )`,
      'CREATE INDEX ix_local_visita_episodio ON mat_visita (episodio_id, inicio_en DESC)',
      // Eventos clínicos inmutables, alertas, remisiones, desenlaces y auditoría append-only.
      `CREATE TABLE mat_evento (
        id TEXT PRIMARY KEY,
        visita_id TEXT NOT NULL REFERENCES mat_visita(id),
        app TEXT NOT NULL DEFAULT 'CPN' CHECK (app = 'CPN'),
        clase TEXT NOT NULL,
        pantalla TEXT NOT NULL,
        sucedido_en TEXT NOT NULL,
        usuario_id TEXT NOT NULL,
        parametro_version_id TEXT NOT NULL REFERENCES mat_parametro_version(id),
        contenido_version_id TEXT NOT NULL REFERENCES mat_contenido_version(id),
        datos_json TEXT NOT NULL,
        corrige_evento_id TEXT REFERENCES mat_evento(id),
        motivo_correccion TEXT,
        sync_status TEXT NOT NULL DEFAULT 'PENDING'
      )`,
      'CREATE INDEX ix_local_evento_visita ON mat_evento (visita_id, sucedido_en DESC)',
      `CREATE TABLE mat_alerta (
        id TEXT PRIMARY KEY,
        evento_id TEXT NOT NULL REFERENCES mat_evento(id),
        visita_id TEXT NOT NULL REFERENCES mat_visita(id),
        codigo TEXT NOT NULL,
        gravedad TEXT NOT NULL,
        texto TEXT NOT NULL,
        gestionada_en TEXT,
        resolucion TEXT,
        base_rowversion TEXT,
        UNIQUE (evento_id, codigo)
      )`,
      `CREATE TABLE mat_remision (
        id TEXT PRIMARY KEY,
        visita_id TEXT NOT NULL REFERENCES mat_visita(id),
        alerta_id TEXT REFERENCES mat_alerta(id),
        destino_txt TEXT NOT NULL,
        urgencia TEXT NOT NULL,
        motivo TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'INDICADA',
        actualizado_en TEXT NOT NULL
      )`,
      `CREATE TABLE mat_desenlace (
        id TEXT PRIMARY KEY,
        episodio_id TEXT NOT NULL REFERENCES mat_episodio(id),
        codigo TEXT NOT NULL,
        estado_materno TEXT NOT NULL,
        peso_nacer_g INTEGER,
        estado_neonatal TEXT,
        detalle TEXT,
        registrado_en TEXT NOT NULL
      )`,
      `CREATE TABLE mat_cpn_sivigila (
        id TEXT PRIMARY KEY,
        visita_id TEXT NOT NULL REFERENCES mat_visita(id),
        condicion TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'NOTIFICADA', 'DESCARTADA')),
        nota TEXT,
        creado_en TEXT NOT NULL
      )`,
      `CREATE TABLE mat_auditoria (
        id TEXT PRIMARY KEY,
        app TEXT NOT NULL DEFAULT 'CPN',
        usuario_id TEXT,
        visita_id TEXT,
        ocurrido_en TEXT NOT NULL,
        accion TEXT NOT NULL,
        objeto_tipo TEXT NOT NULL,
        objeto_id TEXT,
        exito INTEGER NOT NULL CHECK (exito IN (0, 1))
      )`,
      `CREATE TABLE local_sync_state (
        stream_name TEXT PRIMARY KEY,
        last_cursor TEXT,
        last_synced_at TEXT
      )`,
      // Extensiones no destructivas sobre la cola outbox v1.
      'ALTER TABLE outbox ADD COLUMN sync_order INTEGER NOT NULL DEFAULT 3',
      'ALTER TABLE outbox ADD COLUMN payload_sha256 TEXT',
      'ALTER TABLE outbox ADD COLUMN base_rowversion TEXT',
    ],
  },
];

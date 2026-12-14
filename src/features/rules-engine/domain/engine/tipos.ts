/**
 * Strict TypeScript type definitions for the Control Prenatal (CPN) Rule Engine.
 * Erasable-only type declarations compatible with Node.js native TypeScript
 * execution and React Native / Expo strict compilation.
 *
 * @author Arquitectura Software CPN
 * @version 1.0.0
 */

export type Operador =
  | "=="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "in"
  | "not in"
  | "between"
  | "is null"
  | "not null";

export type SeveridadAlerta = "critica" | "alta" | "media" | "info";
export type TipoVariable = "boolean" | "date" | "integer" | "number" | "string" | "array";
export type ValorClinico = string | number | boolean | readonly string[] | null | undefined;
export type DatosClinicos = Readonly<Record<string, ValorClinico>>;

export interface CondicionAtomica {
  readonly var: string;
  readonly op: Operador;
  readonly valor?: unknown;
}

export interface CondicionAll {
  readonly all: readonly Condicion[];
}

export interface CondicionAny {
  readonly any: readonly Condicion[];
}

export interface CondicionNot {
  readonly not: Condicion;
}

export type Condicion = CondicionAtomica | CondicionAll | CondicionAny | CondicionNot;

export interface AccionNavegar {
  readonly tipo: "navegar";
  readonly destino?: string;
  readonly destinoDesdeVariable?: string;
}

export interface AccionAlerta {
  readonly tipo: "alerta";
  readonly severidad: SeveridadAlerta;
  readonly codigo: string;
  readonly texto: string;
}

export interface AccionConducta {
  readonly tipo: "conducta";
  readonly texto: string;
}

export interface AccionRemision {
  readonly tipo: "remision";
  readonly destino: string;
  readonly urgencia: "inmediata" | "prioritaria" | "rutinaria";
  readonly motivo: string;
}

export interface AccionNotificacion {
  readonly tipo: "notificacion";
  readonly sistema: string;
  readonly evento: string;
}

export type Accion =
  | AccionNavegar
  | AccionAlerta
  | AccionConducta
  | AccionRemision
  | AccionNotificacion;

export interface Regla {
  readonly id: string;
  readonly pantalla: string;
  readonly prioridad: number;
  readonly nombre: string;
  readonly trazabilidad: string;
  readonly esPorDefecto: boolean;
  readonly detenerEvaluacion: boolean;
  readonly grupoExclusivo: string | null;
  readonly supuesto: string | null;
  readonly huAsociadas?: readonly string[];
  readonly condicion: Condicion;
  readonly acciones: readonly Accion[];
  readonly explicacion: string;
}

export interface RangoCaptura {
  readonly min?: number;
  readonly max?: number;
  readonly edadMin?: number;
  readonly edadMax?: number;
}

export interface ObligatoriaCondicional {
  readonly pantalla: string;
  readonly condicion: Condicion;
  readonly descripcion: string;
}

export interface EsquemaVariable {
  readonly etiqueta: string;
  readonly tipo: TipoVariable;
  readonly unidad: string | null;
  readonly valoresPermitidos: readonly (string | boolean)[] | null;
  readonly rangoCaptura: RangoCaptura | null;
  readonly rangoBloqueante: boolean;
  readonly noFutura?: boolean;
  readonly obligatoriaEn: readonly string[];
  readonly obligatoriaCondicional?: ObligatoriaCondicional;
  readonly mostrarCondicional?: Condicion;
  readonly descripcion: string;
  readonly ejemplo?: ValorClinico;
}

export interface EsquemaPantalla {
  readonly id: string;
  readonly paginaPdf: number;
  readonly nombre: string;
  readonly tipo: string;
  readonly siguientePorDefecto: string;
  readonly ambiguedades: readonly string[];
  readonly huAsociadas?: readonly string[];
  readonly variablesEntrada: readonly string[];
  readonly descripcion: string;
}

export interface MunicipioDane {
  readonly codigo: string;
  readonly nombre: string;
  readonly departamento: string;
  readonly endemicoMalaria: boolean;
  readonly endemicoChagas: boolean;
}

export interface AmbiguedadMeta {
  readonly tipo: "SUPUESTO" | "AMBAR";
  readonly pantalla: string;
  readonly titulo: string;
  readonly descripcion: string;
}

export interface ConjuntoReglas {
  readonly meta: {
    readonly nombre: string;
    readonly version: string;
    readonly fecha: string;
    readonly fuentePrincipal: string;
    readonly fuenteComplementaria: string;
    readonly fuenteHistoriasUsuario?: string;
    readonly nodosTerminales: readonly string[];
  };
  readonly catalogos: {
    readonly municipiosDane: readonly MunicipioDane[];
    readonly ambiguedades: Readonly<Record<string, AmbiguedadMeta>>;
  };
  readonly pantallas: readonly EsquemaPantalla[];
  readonly variables: Readonly<Record<string, EsquemaVariable>>;
  readonly variablesDerivadas: readonly string[];
  readonly reglas: readonly Regla[];
}

export interface AlertaEmitida {
  readonly reglaId: string;
  readonly pantalla: string;
  readonly severidad: SeveridadAlerta;
  readonly codigo: string;
  readonly texto: string;
  readonly trazabilidad: string;
  readonly supuesto: string | null;
}

export interface ConductaEmitida {
  readonly reglaId: string;
  readonly pantalla: string;
  readonly texto: string;
  readonly trazabilidad: string;
  readonly supuesto: string | null;
}

export interface RemisionEmitida {
  readonly reglaId: string;
  readonly pantalla: string;
  readonly destino: string;
  readonly urgencia: "inmediata" | "prioritaria" | "rutinaria";
  readonly motivo: string;
  readonly trazabilidad: string;
}

export interface NotificacionEmitida {
  readonly reglaId: string;
  readonly pantalla: string;
  readonly sistema: string;
  readonly evento: string;
  readonly trazabilidad: string;
}

export interface VariablesDerivadas {
  readonly edad_materna: number | null;
  readonly eg_total_dias: number | null;
  readonly eg_semanas: number | null;
  readonly eg_dias: number | null;
  readonly eg_formato: string | null;
  readonly fpp: string | null;
  readonly fuente_eg: "Ecografia" | "FUM" | null;
  readonly trimestre: 1 | 2 | 3 | null;
  readonly eg_mayor_igual_20: boolean | null;
  readonly imc: number | null;
  readonly clasificacion_imc_adulto: "Bajo peso" | "Normal" | "Sobrepeso" | "Obesidad" | null;
  readonly es_nulipara: boolean | null;
  readonly meta_controles: 7 | 10 | null;
  readonly edad_materna_riesgo: boolean | null;
  readonly tiene_factor_riesgo_obstetrico: boolean | null;
  readonly zona_endemica_malaria: boolean;
  readonly zona_endemica_chagas: boolean;
  readonly transaminasas_elevadas: boolean;
  readonly egb_factores_riesgo_presentes: boolean;
  readonly proxima_cita_semanas: 2 | 4 | null;
  readonly conteo_alertas_criticas: number;
  readonly conteo_alertas_altas: number;
}

export interface ErrorValidacion {
  readonly variable: string;
  readonly codigo: string;
  readonly mensaje: string;
}

export interface AdvertenciaRango {
  readonly variable: string;
  readonly valor: ValorClinico;
  readonly rangoEsperado: string;
  readonly confirmada: boolean;
  readonly mensaje: string;
}

export interface ResultadoValidacion {
  readonly valido: boolean;
  readonly requiereConfirmacion: boolean;
  readonly errores: readonly ErrorValidacion[];
  readonly advertenciasRango: readonly AdvertenciaRango[];
}

export interface TrazaCondicion {
  readonly variable: string;
  readonly operador: Operador;
  readonly valorEsperado: unknown;
  readonly valorActual: unknown;
  readonly cumple: boolean;
}

export interface ExplicacionRegla {
  readonly reglaId: string;
  readonly nombre: string;
  readonly prioridad: number;
  readonly esPorDefecto: boolean;
  readonly grupoExclusivo: string | null;
  readonly trazabilidad: string;
  readonly huAsociadas: readonly string[];
  readonly supuesto: AmbiguedadMeta | null;
  readonly explicacion: string;
  readonly condicionesEvaluadas: readonly TrazaCondicion[];
}

export interface EstadoEvaluacion {
  readonly datos: DatosClinicos;
  readonly alertasPrevias?: readonly AlertaEmitida[];
}

export interface OpcionesEvaluacion {
  readonly omitirValidacion?: boolean;
  readonly requerirConfirmacionRango?: boolean;
  readonly confirmadosFueraRango?: readonly string[];
  readonly fechaReferencia?: string;
}

export interface ResultadoEvaluacion {
  readonly valido: boolean;
  readonly pantallaActual: string;
  readonly siguientePantalla: string;
  readonly esTerminal: boolean;
  readonly alertas: readonly AlertaEmitida[];
  readonly conductas: readonly ConductaEmitida[];
  readonly remisiones: readonly RemisionEmitida[];
  readonly notificaciones: readonly NotificacionEmitida[];
  readonly variablesDerivadas: VariablesDerivadas;
  readonly validacion: ResultadoValidacion;
  readonly reglasDisparadas: readonly string[];
  readonly explicabilidad: readonly ExplicacionRegla[];
  readonly estadoActualizado: {
    readonly datos: DatosClinicos;
    readonly variablesDerivadas: VariablesDerivadas;
  };
}

export interface PasoHistorial {
  readonly pantalla: string;
  readonly datosIngresados: DatosClinicos;
  readonly snapshotDatosAntes: DatosClinicos;
  readonly resultado: ResultadoEvaluacion;
}

export interface SesionCPN {
  readonly pantallaActual: string;
  readonly datos: DatosClinicos;
  readonly variablesDerivadas: VariablesDerivadas | null;
  readonly historial: readonly PasoHistorial[];
  readonly alertasAcumuladas: readonly AlertaEmitida[];
  readonly conductasAcumuladas: readonly ConductaEmitida[];
  readonly remisionesAcumuladas: readonly RemisionEmitida[];
  readonly notificacionesAcumuladas: readonly NotificacionEmitida[];
  readonly finalizada: boolean;
}

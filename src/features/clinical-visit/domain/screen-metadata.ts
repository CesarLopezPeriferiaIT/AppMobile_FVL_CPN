/**
 * Pure domain metadata for CPN clinical screens: fail-closed screen-to-module
 * RBAC mapping, conditional visibility evaluator, field descriptors from
 * reglas_cpn.json, and persistent P-00 header summary builder.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { CpnModule } from '../../authentication/domain/rbac-policy';
import type {
  AlertaEmitida,
  Condicion,
  ConjuntoReglas,
  DatosClinicos,
  EsquemaPantalla,
  EsquemaVariable,
  VariablesDerivadas,
} from '../../rules-engine/domain/engine/tipos';

export type ScreenFieldDescriptor = {
  readonly key: string;
  readonly schema: EsquemaVariable;
  readonly visible: boolean;
  readonly required: boolean;
};

export type ClinicalHeaderSummary = {
  readonly codigoCorto: string;
  readonly edadMaterna: number | null;
  readonly egTexto: string;
  readonly trimestre: 1 | 2 | 3 | null;
  readonly riesgoGlobal: 'CRITICO' | 'ALTO' | 'BAJO';
  readonly alertasCriticasCount: number;
  readonly modoEmergencia: boolean;
};

const SCREEN_TO_MODULE_MAP: Readonly<Record<string, CpnModule>> = {
  P01: 'INGRESO_RIESGO',
  P02: 'INGRESO_RIESGO',
  P03: 'INGRESO_RIESGO',
  P04: 'INGRESO_RIESGO',
  P05: 'INGRESO_RIESGO',
  P06: 'TAMIZAJE_GENERAL',
  P07: 'TAMIZAJE_GENERAL',
  P08: 'TAMIZAJE_VIH',
  P09: 'ENDOCRINO_ESPECIAL',
  P10: 'ENDOCRINO_ESPECIAL',
  P11: 'TAMIZAJE_GENERAL',
  P12: 'TAMIZAJE_GENERAL',
  P13: 'TAMIZAJE_GENERAL',
  P14: 'INFEC_DIRIGIDA',
  P15: 'INFEC_DIRIGIDA',
  P16: 'INFEC_DIRIGIDA',
  P17: 'HTA_PREVENCION',
  P18: 'HTA_PREVENCION',
  P19: 'ECOGRAFIAS',
  P20: 'HTA_PREVENCION',
  P21: 'BIENESTAR_PARTO_CIERRE',
  P22: 'BIENESTAR_PARTO_CIERRE',
  P24: 'BIENESTAR_PARTO_CIERRE',
  P25: 'BIENESTAR_PARTO_CIERRE',
};

export const mapScreenToModule = (screenId: string): CpnModule | null =>
  SCREEN_TO_MODULE_MAP[screenId] ?? null;

const resolveFieldValue = (
  varName: string,
  datos: DatosClinicos,
  derivadas: Partial<VariablesDerivadas>,
): unknown => {
  if (varName in datos && datos[varName] !== undefined) {
    return datos[varName];
  }
  const derivedMap = derivadas as Readonly<Record<string, unknown>>;
  return varName in derivedMap ? derivedMap[varName] : undefined;
};

export const evaluateConditionNode = (
  condicion: Condicion,
  datos: DatosClinicos,
  derivadas: Partial<VariablesDerivadas> = {},
): boolean => {
  if ('all' in condicion) {
    return condicion.all.every((child) => evaluateConditionNode(child, datos, derivadas));
  }
  if ('any' in condicion) {
    return condicion.any.some((child) => evaluateConditionNode(child, datos, derivadas));
  }
  if ('not' in condicion) {
    return !evaluateConditionNode(condicion.not, datos, derivadas);
  }

  const actual = resolveFieldValue(condicion.var, datos, derivadas);
  const expected = condicion.valor;

  switch (condicion.op) {
    case 'is null':
      return actual === null || actual === undefined || actual === '';
    case 'not null':
      return actual !== null && actual !== undefined && actual !== '';
    case '==':
      return actual === expected;
    case '!=':
      return actual !== expected;
    case '<':
      return typeof actual === 'number' && typeof expected === 'number' && actual < expected;
    case '<=':
      return typeof actual === 'number' && typeof expected === 'number' && actual <= expected;
    case '>':
      return typeof actual === 'number' && typeof expected === 'number' && actual > expected;
    case '>=':
      return typeof actual === 'number' && typeof expected === 'number' && actual >= expected;
    case 'in':
      return Array.isArray(expected) && expected.includes(actual);
    case 'not in':
      return Array.isArray(expected) && !expected.includes(actual);
    case 'between':
      if (
        typeof actual === 'number' &&
        Array.isArray(expected) &&
        expected.length === 2 &&
        typeof expected[0] === 'number' &&
        typeof expected[1] === 'number'
      ) {
        return actual >= expected[0] && actual <= expected[1];
      }
      return false;
    default:
      return false;
  }
};

export const getScreenSchema = (
  screenId: string,
  reglas: ConjuntoReglas,
): EsquemaPantalla | null =>
  reglas.pantallas.find((pantalla) => pantalla.id === screenId) ?? null;

export const getScreenFields = (
  screenId: string,
  reglas: ConjuntoReglas,
  datos: DatosClinicos,
  derivadas: Partial<VariablesDerivadas> = {},
): readonly ScreenFieldDescriptor[] => {
  const screen = getScreenSchema(screenId, reglas);
  if (!screen) {
    return [];
  }
  const fields: ScreenFieldDescriptor[] = [];
  for (const key of screen.variablesEntrada) {
    const schema = reglas.variables[key];
    if (!schema) {
      continue;
    }
    const visible = schema.mostrarCondicional
      ? evaluateConditionNode(schema.mostrarCondicional, datos, derivadas)
      : true;
    const conditionallyRequired =
      schema.obligatoriaCondicional && schema.obligatoriaCondicional.pantalla === screenId
        ? evaluateConditionNode(schema.obligatoriaCondicional.condicion, datos, derivadas)
        : false;
    const required = visible && (schema.obligatoriaEn.includes(screenId) || conditionallyRequired);
    fields.push({ key, schema, visible, required });
  }
  return fields;
};

export const buildClinicalHeaderSummary = (input: {
  readonly codigoCorto: string;
  readonly derivadas: VariablesDerivadas;
  readonly alertas: readonly AlertaEmitida[];
  readonly modoEmergencia?: boolean;
}): ClinicalHeaderSummary => {
  const alertasCriticasCount = input.alertas.filter((a) => a.severidad === 'critica').length;
  const hasHighAlert = input.alertas.some((a) => a.severidad === 'alta');
  const riesgoGlobal: ClinicalHeaderSummary['riesgoGlobal'] =
    alertasCriticasCount > 0
      ? 'CRITICO'
      : hasHighAlert || input.derivadas.tiene_factor_riesgo_obstetrico
        ? 'ALTO'
        : 'BAJO';

  return {
    codigoCorto: input.codigoCorto,
    edadMaterna: input.derivadas.edad_materna,
    egTexto: input.derivadas.eg_formato ?? 'Sin datar',
    trimestre: input.derivadas.trimestre,
    riesgoGlobal,
    alertasCriticasCount,
    modoEmergencia: Boolean(input.modoEmergencia),
  };
};

/**
 * Domain wrapper around the pure CPN rule engine that enforces the approved
 * clinical scope (excluding intrapartum screen P23 from CPN navigation).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  avanzarPaso,
  calcularVariablesDerivadas,
  crearSesion,
  evaluar,
  retrocederYReevaluar,
  validarEntradas,
  type ConjuntoReglas,
  type DatosClinicos,
  type OpcionesEvaluacion,
  type ResultadoEvaluacion,
  type SesionCPN,
  type VariablesDerivadas,
} from './engine/motor';

const EXCLUDED_SCREEN_ID = 'P23';
const REDIRECT_AFTER_EXCLUDED = 'P24';

const normalizeScreenTarget = (screenId: string): string =>
  screenId === EXCLUDED_SCREEN_ID ? REDIRECT_AFTER_EXCLUDED : screenId;

const sanitizeResultado = (resultado: ResultadoEvaluacion): ResultadoEvaluacion => {
  const nextScreen = normalizeScreenTarget(resultado.siguientePantalla);
  return nextScreen === resultado.siguientePantalla
    ? resultado
    : { ...resultado, siguientePantalla: nextScreen };
};

const sanitizeSession = (sesion: SesionCPN): SesionCPN => {
  const current = normalizeScreenTarget(sesion.pantallaActual);
  return current === sesion.pantallaActual ? sesion : { ...sesion, pantallaActual: current };
};

export const createClinicalSession = (datosIniciales?: DatosClinicos): SesionCPN =>
  crearSesion(datosIniciales);

export const computeDerivedClinicalVariables = (
  datos: DatosClinicos,
  reglas: ConjuntoReglas,
  alertasPrevias: SesionCPN['alertasAcumuladas'] = [],
  fechaReferencia?: string,
): VariablesDerivadas => calcularVariablesDerivadas(datos, reglas, alertasPrevias, fechaReferencia);

export const validateScreenInput = (
  pantalla: string,
  datos: DatosClinicos,
  reglas: ConjuntoReglas,
  opciones?: OpcionesEvaluacion,
) => {
  const target = normalizeScreenTarget(pantalla);
  const derivadas = calcularVariablesDerivadas(datos, reglas, [], opciones?.fechaReferencia);
  return validarEntradas(datos, derivadas, target, reglas, opciones);
};

export const evaluateClinicalScreen = (
  pantalla: string,
  datos: DatosClinicos,
  reglas: ConjuntoReglas,
  opciones?: OpcionesEvaluacion,
): ResultadoEvaluacion =>
  sanitizeResultado(evaluar({ datos }, normalizeScreenTarget(pantalla), reglas, opciones));

export const advanceClinicalStep = (
  sesion: SesionCPN,
  nuevosDatos: DatosClinicos,
  reglas: ConjuntoReglas,
  opciones?: OpcionesEvaluacion,
): { readonly sesionActualizada: SesionCPN; readonly resultado: ResultadoEvaluacion } => {
  const { sesionActualizada, resultado } = avanzarPaso(
    sanitizeSession(sesion),
    nuevosDatos,
    reglas,
    opciones,
  );
  return {
    sesionActualizada: sanitizeSession(sesionActualizada),
    resultado: sanitizeResultado(resultado),
  };
};

export const rewindClinicalStep = (
  sesion: SesionCPN,
  pantallaObjetivo: string,
  cambios: DatosClinicos,
  reglas: ConjuntoReglas,
  opciones?: OpcionesEvaluacion,
): {
  readonly sesionActualizada: SesionCPN;
  readonly resultadoEditado: ResultadoEvaluacion;
  readonly pasosReevaluados: readonly string[];
} => {
  const { sesionActualizada, resultadoEditado, pasosReevaluados } = retrocederYReevaluar(
    sanitizeSession(sesion),
    normalizeScreenTarget(pantallaObjetivo),
    cambios,
    reglas,
    opciones,
  );
  return {
    sesionActualizada: sanitizeSession(sesionActualizada),
    resultadoEditado: sanitizeResultado(resultadoEditado),
    pasosReevaluados,
  };
};

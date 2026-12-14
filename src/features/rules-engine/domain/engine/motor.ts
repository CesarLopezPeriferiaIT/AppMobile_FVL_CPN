/**
 * Core pure-functional declarative Rule Engine for Control Prenatal (CPN).
 * Evaluates external JSON rules with deterministic priority ordering, exclusive
 * groups, explicit default fallback per screen, explainability traces, and
 * immutable session management with back/edit re-evaluation.
 *
 * @author Arquitectura Software CPN
 * @version 1.0.0
 */

import type {
  AlertaEmitida,
  ConductaEmitida,
  ConjuntoReglas,
  DatosClinicos,
  EstadoEvaluacion,
  ExplicacionRegla,
  NotificacionEmitida,
  OpcionesEvaluacion,
  PasoHistorial,
  Regla,
  RemisionEmitida,
  ResultadoEvaluacion,
  ResultadoValidacion,
  SesionCPN,
  TrazaCondicion,
} from "./tipos";
import { calcularVariablesDerivadas, evaluarCondicion } from "./derivadas";
import { validarEntradas } from "./validador";

export * from "./tipos";
export {
  parsearFechaIsoUtc,
  calcularEdadMaterna,
  calcularVariablesDerivadas,
  evaluarOperador,
  evaluarCondicion,
} from "./derivadas";
export { validarEntradas } from "./validador";

/**
 * Evalúa la pantalla actual con el estado clínico acumulado y el JSON de reglas,
 * devolviendo el siguiente destino, alertas, conductas, remisiones, notificaciones,
 * variables derivadas y explicabilidad detallada de cada regla disparada.
 */
export function evaluar(
  estado: EstadoEvaluacion,
  pantallaActual: string,
  conjuntoReglas: ConjuntoReglas,
  opciones: OpcionesEvaluacion = {}
): ResultadoEvaluacion {
  const datosNormalizados: DatosClinicos = { ...estado.datos };
  const alertasPrevias = estado.alertasPrevias ?? [];

  const variablesDerivadas = calcularVariablesDerivadas(
    datosNormalizados,
    conjuntoReglas,
    alertasPrevias,
    opciones.fechaReferencia
  );

  const validacion: ResultadoValidacion = opciones.omitirValidacion
    ? { valido: true, requiereConfirmacion: false, errores: [], advertenciasRango: [] }
    : validarEntradas(datosNormalizados, variablesDerivadas, pantallaActual, conjuntoReglas, opciones);

  const terminales = new Set(conjuntoReglas.meta.nodosTerminales);

  if (!validacion.valido) {
    return {
      valido: false,
      pantallaActual,
      siguientePantalla: pantallaActual,
      esTerminal: false,
      alertas: [],
      conductas: [],
      remisiones: [],
      notificaciones: [],
      variablesDerivadas,
      validacion,
      reglasDisparadas: [],
      explicabilidad: [],
      estadoActualizado: { datos: datosNormalizados, variablesDerivadas },
    };
  }

  const contexto: Record<string, unknown> = {
    ...datosNormalizados,
    ...variablesDerivadas,
  };

  const reglasPantalla = conjuntoReglas.reglas
    .filter((r) => r.pantalla === pantallaActual)
    .sort((a, b) => a.prioridad - b.prioridad);

  const reglasEspecificas = reglasPantalla.filter((r) => !r.esPorDefecto);
  const reglaPorDefecto = reglasPantalla.find((r) => r.esPorDefecto);

  const reglasActivas: { readonly regla: Regla; readonly trazas: readonly TrazaCondicion[] }[] = [];
  const gruposResueltos = new Set<string>();

  for (const regla of reglasEspecificas) {
    if (regla.grupoExclusivo !== null && gruposResueltos.has(regla.grupoExclusivo)) {
      continue;
    }
    const evalCond = evaluarCondicion(regla.condicion, contexto);
    if (evalCond.cumple) {
      reglasActivas.push({ regla, trazas: evalCond.trazas });
      if (regla.grupoExclusivo !== null) {
        gruposResueltos.add(regla.grupoExclusivo);
      }
      if (regla.detenerEvaluacion) {
        break;
      }
    }
  }

  // Garantía anti-fallo silencioso: si ninguna regla específica coincide, dispara la regla por defecto.
  if (reglasActivas.length === 0 && reglaPorDefecto !== undefined) {
    const evalDef = evaluarCondicion(reglaPorDefecto.condicion, contexto);
    reglasActivas.push({ regla: reglaPorDefecto, trazas: evalDef.trazas });
  }

  const alertas: AlertaEmitida[] = [];
  const conductas: ConductaEmitida[] = [];
  const remisiones: RemisionEmitida[] = [];
  const notificaciones: NotificacionEmitida[] = [];
  const explicabilidad: ExplicacionRegla[] = [];

  const pantallaEsquema = conjuntoReglas.pantallas.find((p) => p.id === pantallaActual);
  let siguientePantalla: string | null = null;

  for (const { regla, trazas } of reglasActivas) {
    const supuestoMeta =
      regla.supuesto !== null
        ? (conjuntoReglas.catalogos.ambiguedades[regla.supuesto] ?? null)
        : null;

    explicabilidad.push({
      reglaId: regla.id,
      nombre: regla.nombre,
      prioridad: regla.prioridad,
      esPorDefecto: regla.esPorDefecto,
      grupoExclusivo: regla.grupoExclusivo,
      trazabilidad: regla.trazabilidad,
      huAsociadas: regla.huAsociadas ?? [],
      supuesto: supuestoMeta,
      explicacion: regla.explicacion,
      condicionesEvaluadas: trazas,
    });

    for (const accion of regla.acciones) {
      if (accion.tipo === "navegar" && siguientePantalla === null) {
        if (accion.destino !== undefined) {
          siguientePantalla = accion.destino;
        } else if (accion.destinoDesdeVariable !== undefined) {
          const destinoDin = contexto[accion.destinoDesdeVariable];
          if (typeof destinoDin === "string" && destinoDin.length > 0) {
            siguientePantalla = destinoDin;
          }
        }
      } else if (accion.tipo === "alerta") {
        alertas.push({
          reglaId: regla.id,
          pantalla: pantallaActual,
          severidad: accion.severidad,
          codigo: accion.codigo,
          texto: accion.texto,
          trazabilidad: regla.trazabilidad,
          supuesto: regla.supuesto,
        });
      } else if (accion.tipo === "conducta") {
        conductas.push({
          reglaId: regla.id,
          pantalla: pantallaActual,
          texto: accion.texto,
          trazabilidad: regla.trazabilidad,
          supuesto: regla.supuesto,
        });
      } else if (accion.tipo === "remision") {
        remisiones.push({
          reglaId: regla.id,
          pantalla: pantallaActual,
          destino: accion.destino,
          urgencia: accion.urgencia,
          motivo: accion.motivo,
          trazabilidad: regla.trazabilidad,
        });
      } else if (accion.tipo === "notificacion") {
        notificaciones.push({
          reglaId: regla.id,
          pantalla: pantallaActual,
          sistema: accion.sistema,
          evento: accion.evento,
          trazabilidad: regla.trazabilidad,
        });
      }
    }
  }

  const destinoFinal = siguientePantalla ?? pantallaEsquema?.siguientePorDefecto ?? "FIN_VISITA";

  return {
    valido: true,
    pantallaActual,
    siguientePantalla: destinoFinal,
    esTerminal: terminales.has(destinoFinal),
    alertas,
    conductas,
    remisiones,
    notificaciones,
    variablesDerivadas,
    validacion,
    reglasDisparadas: reglasActivas.map((item) => item.regla.id),
    explicabilidad,
    estadoActualizado: {
      datos: datosNormalizados,
      variablesDerivadas,
    },
  };
}

/** Crea una nueva sesión inmutable de evaluación CPN iniciando en P01. */
export function crearSesion(datosIniciales: DatosClinicos = {}): SesionCPN {
  return {
    pantallaActual: "P01",
    datos: { ...datosIniciales },
    variablesDerivadas: null,
    historial: [],
    alertasAcumuladas: [],
    conductasAcumuladas: [],
    remisionesAcumuladas: [],
    notificacionesAcumuladas: [],
    finalizada: false,
  };
}

/** Avanza un paso en la sesión registrando datos de la pantalla actual y acumulando resultados. */
export function avanzarPaso(
  sesion: SesionCPN,
  nuevosDatos: DatosClinicos,
  conjuntoReglas: ConjuntoReglas,
  opciones: OpcionesEvaluacion = {}
): { readonly sesionActualizada: SesionCPN; readonly resultado: ResultadoEvaluacion } {
  const snapshotAntes = { ...sesion.datos };
  const datosCombinados: DatosClinicos = { ...sesion.datos, ...nuevosDatos };
  const resultado = evaluar(
    { datos: datosCombinados, alertasPrevias: sesion.alertasAcumuladas },
    sesion.pantallaActual,
    conjuntoReglas,
    opciones
  );

  if (!resultado.valido) {
    return { sesionActualizada: sesion, resultado };
  }

  const nuevoPaso: PasoHistorial = {
    pantalla: sesion.pantallaActual,
    datosIngresados: { ...nuevosDatos },
    snapshotDatosAntes: snapshotAntes,
    resultado,
  };

  const sesionActualizada: SesionCPN = {
    pantallaActual: resultado.siguientePantalla,
    datos: datosCombinados,
    variablesDerivadas: resultado.variablesDerivadas,
    historial: [...sesion.historial, nuevoPaso],
    alertasAcumuladas: [...sesion.alertasAcumuladas, ...resultado.alertas],
    conductasAcumuladas: [...sesion.conductasAcumuladas, ...resultado.conductas],
    remisionesAcumuladas: [...sesion.remisionesAcumuladas, ...resultado.remisiones],
    notificacionesAcumuladas: [...sesion.notificacionesAcumuladas, ...resultado.notificaciones],
    finalizada: resultado.esTerminal,
  };

  return { sesionActualizada, resultado };
}

/**
 * Permite volver a una pantalla ya visitada, modificar uno o más datos y
 * reevaluar limpiamente la pantalla editada y las pantallas posteriores que
 * sigan perteneciendo a la nueva ruta determinista.
 */
export function retrocederYReevaluar(
  sesion: SesionCPN,
  pantallaEditada: string,
  nuevosDatosPantalla: DatosClinicos,
  conjuntoReglas: ConjuntoReglas,
  opciones: OpcionesEvaluacion = {}
): {
  readonly sesionActualizada: SesionCPN;
  readonly resultadoEditado: ResultadoEvaluacion;
  readonly pasosReevaluados: readonly string[];
} {
  const indice = sesion.historial.findIndex((p) => p.pantalla === pantallaEditada);
  if (indice === -1) {
    throw new Error(`La pantalla '${pantallaEditada}' no se encuentra en el historial de la sesión.`);
  }

  const historialPrevio = sesion.historial.slice(0, indice);
  const pasoObjetivo = sesion.historial[indice];
  const pasosPosterioresPrevios = sesion.historial.slice(indice + 1);

  let sesionReconstruida: SesionCPN = {
    pantallaActual: pantallaEditada,
    datos: { ...pasoObjetivo.snapshotDatosAntes },
    variablesDerivadas:
      historialPrevio.length > 0
        ? historialPrevio[historialPrevio.length - 1].resultado.variablesDerivadas
        : null,
    historial: historialPrevio,
    alertasAcumuladas: historialPrevio.flatMap((p) => [...p.resultado.alertas]),
    conductasAcumuladas: historialPrevio.flatMap((p) => [...p.resultado.conductas]),
    remisionesAcumuladas: historialPrevio.flatMap((p) => [...p.resultado.remisiones]),
    notificacionesAcumuladas: historialPrevio.flatMap((p) => [...p.resultado.notificaciones]),
    finalizada: false,
  };

  const datosEditados: DatosClinicos = {
    ...pasoObjetivo.datosIngresados,
    ...nuevosDatosPantalla,
  };
  const { sesionActualizada: trasEdicion, resultado: resultadoEditado } = avanzarPaso(
    sesionReconstruida,
    datosEditados,
    conjuntoReglas,
    opciones
  );

  if (!resultadoEditado.valido) {
    return {
      sesionActualizada: sesion,
      resultadoEditado,
      pasosReevaluados: [],
    };
  }

  sesionReconstruida = trasEdicion;
  const pasosReevaluados: string[] = [pantallaEditada];

  for (const pasoPosterior of pasosPosterioresPrevios) {
    if (sesionReconstruida.finalizada) {
      break;
    }
    if (sesionReconstruida.pantallaActual !== pasoPosterior.pantalla) {
      break;
    }
    const { sesionActualizada: siguienteSesion, resultado: resPost } = avanzarPaso(
      sesionReconstruida,
      pasoPosterior.datosIngresados,
      conjuntoReglas,
      opciones
    );
    if (!resPost.valido) {
      break;
    }
    sesionReconstruida = siguienteSesion;
    pasosReevaluados.push(pasoPosterior.pantalla);
  }

  return {
    sesionActualizada: sesionReconstruida,
    resultadoEditado,
    pasosReevaluados,
  };
}

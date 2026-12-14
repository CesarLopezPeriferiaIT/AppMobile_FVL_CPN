/**
 * Clinical input validator for the Control Prenatal (CPN) Rule Engine.
 * Checks mandatory fields (fixed and conditional), strict data types, closed
 * catalogs, non-future dates, blocking cross-field rules (TAS > TAD), and
 * non-blocking capture ranges with explicit confirmation support.
 *
 * @author Arquitectura Software CPN
 * @version 1.0.0
 */

import type {
  AdvertenciaRango,
  ConjuntoReglas,
  DatosClinicos,
  ErrorValidacion,
  OpcionesEvaluacion,
  ResultadoValidacion,
  VariablesDerivadas,
} from "./tipos";
import {
  esVacio,
  evaluarCondicion,
  fechaHoyIso,
  obtenerNumero,
  parsearFechaIsoUtc,
} from "./derivadas";

/** Valida entradas de una pantalla antes de ejecutar el evaluador de reglas. */
export function validarEntradas(
  datos: DatosClinicos,
  variablesDerivadas: VariablesDerivadas,
  pantallaActual: string,
  conjuntoReglas: ConjuntoReglas,
  opciones: OpcionesEvaluacion = {}
): ResultadoValidacion {
  const pantalla = conjuntoReglas.pantallas.find((p) => p.id === pantallaActual);
  if (!pantalla) {
    return {
      valido: false,
      requiereConfirmacion: false,
      errores: [
        {
          variable: "pantallaActual",
          codigo: "PANTALLA_DESCONOCIDA",
          mensaje: `La pantalla '${pantallaActual}' no existe en el conjunto de reglas.`,
        },
      ],
      advertenciasRango: [],
    };
  }

  const contexto: Record<string, unknown> = { ...datos, ...variablesDerivadas };
  const errores: ErrorValidacion[] = [];
  const advertenciasRango: AdvertenciaRango[] = [];
  const confirmados = new Set(opciones.confirmadosFueraRango ?? []);

  const fechaConsultaStr =
    typeof datos.fecha_consulta === "string" && parsearFechaIsoUtc(datos.fecha_consulta) !== null
      ? datos.fecha_consulta
      : fechaHoyIso(opciones.fechaReferencia);
  const fechaConsultaDt = parsearFechaIsoUtc(fechaConsultaStr);

  for (const nombreVar of pantalla.variablesEntrada) {
    const esquema = conjuntoReglas.variables[nombreVar];
    if (!esquema) {
      continue;
    }
    const valor = datos[nombreVar];

    // 1. Obligatoriedad fija y condicional
    const esObligatoriaFija = esquema.obligatoriaEn.includes(pantallaActual);
    const esObligatoriaCond =
      esquema.obligatoriaCondicional !== undefined &&
      esquema.obligatoriaCondicional.pantalla === pantallaActual &&
      evaluarCondicion(esquema.obligatoriaCondicional.condicion, contexto).cumple;

    if ((esObligatoriaFija || esObligatoriaCond) && esVacio(valor)) {
      errores.push({
        variable: nombreVar,
        codigo: "CAMPO_OBLIGATORIO",
        mensaje: `El campo '${esquema.etiqueta}' (${nombreVar}) es obligatorio en ${pantallaActual}.`,
      });
      continue;
    }

    if (esVacio(valor)) {
      continue;
    }

    // 2. Validación de tipo de dato y listas cerradas
    if (esquema.tipo === "boolean" && typeof valor !== "boolean") {
      errores.push({
        variable: nombreVar,
        codigo: "TIPO_INVALIDO",
        mensaje: `El campo '${esquema.etiqueta}' requiere un valor booleano (true/false).`,
      });
      continue;
    }
    if (esquema.tipo === "integer") {
      if (typeof valor !== "number" || !Number.isInteger(valor)) {
        errores.push({
          variable: nombreVar,
          codigo: "TIPO_INVALIDO",
          mensaje: `El campo '${esquema.etiqueta}' requiere un número entero.`,
        });
        continue;
      }
    }
    if (esquema.tipo === "number") {
      if (typeof valor !== "number" || !Number.isFinite(valor)) {
        errores.push({
          variable: nombreVar,
          codigo: "TIPO_INVALIDO",
          mensaje: `El campo '${esquema.etiqueta}' requiere un valor numérico.`,
        });
        continue;
      }
    }
    if (esquema.tipo === "string" && typeof valor !== "string") {
      errores.push({
        variable: nombreVar,
        codigo: "TIPO_INVALIDO",
        mensaje: `El campo '${esquema.etiqueta}' requiere texto.`,
      });
      continue;
    }
    if (esquema.tipo === "date") {
      const dt = parsearFechaIsoUtc(valor);
      if (dt === null) {
        errores.push({
          variable: nombreVar,
          codigo: "FECHA_INVALIDA",
          mensaje: `El campo '${esquema.etiqueta}' debe tener formato válido YYYY-MM-DD.`,
        });
        continue;
      }
      if (esquema.noFutura && fechaConsultaDt !== null && dt.getTime() > fechaConsultaDt.getTime()) {
        errores.push({
          variable: nombreVar,
          codigo: "FECHA_FUTURA",
          mensaje: `El campo '${esquema.etiqueta}' no puede ser una fecha futura respecto a la consulta (${fechaConsultaStr}).`,
        });
        continue;
      }
      if (
        nombreVar === "fecha_nacimiento" &&
        esquema.rangoCaptura?.edadMin !== undefined &&
        esquema.rangoCaptura?.edadMax !== undefined &&
        variablesDerivadas.edad_materna !== null
      ) {
        const edad = variablesDerivadas.edad_materna;
        if (edad < esquema.rangoCaptura.edadMin || edad > esquema.rangoCaptura.edadMax) {
          advertenciasRango.push({
            variable: nombreVar,
            valor,
            rangoEsperado: `${esquema.rangoCaptura.edadMin}-${esquema.rangoCaptura.edadMax} años`,
            confirmada: confirmados.has(nombreVar),
            mensaje: `Edad calculada (${edad} años) fuera del rango usual (${esquema.rangoCaptura.edadMin}-${esquema.rangoCaptura.edadMax} años). Confirmar valor.`,
          });
        }
      }
    }
    if (esquema.tipo === "array") {
      if (!Array.isArray(valor)) {
        errores.push({
          variable: nombreVar,
          codigo: "TIPO_INVALIDO",
          mensaje: `El campo '${esquema.etiqueta}' requiere una lista de valores.`,
        });
        continue;
      }
      if (esquema.valoresPermitidos !== null) {
        const permitidos = new Set<unknown>(esquema.valoresPermitidos);
        const invalidos = valor.filter((v) => !permitidos.has(v));
        if (invalidos.length > 0) {
          errores.push({
            variable: nombreVar,
            codigo: "VALOR_NO_PERMITIDO",
            mensaje: `Valores no permitidos en '${esquema.etiqueta}': ${invalidos.join(", ")}.`,
          });
          continue;
        }
      }
    } else if (esquema.valoresPermitidos !== null) {
      const permitidos = new Set<unknown>(esquema.valoresPermitidos);
      if (!permitidos.has(valor)) {
        errores.push({
          variable: nombreVar,
          codigo: "VALOR_NO_PERMITIDO",
          mensaje: `El valor '${String(valor)}' no está permitido para '${esquema.etiqueta}'.`,
        });
        continue;
      }
    }

    // 3. Validación de rango numérico (bloqueante vs. confirmación no bloqueante)
    if (
      (esquema.tipo === "integer" || esquema.tipo === "number") &&
      typeof valor === "number" &&
      esquema.rangoCaptura !== null &&
      esquema.rangoCaptura.min !== undefined &&
      esquema.rangoCaptura.max !== undefined
    ) {
      const { min, max } = esquema.rangoCaptura;
      if (valor < min || valor > max) {
        if (esquema.rangoBloqueante) {
          errores.push({
            variable: nombreVar,
            codigo: "RANGO_BLOQUEANTE",
            mensaje: `El campo '${esquema.etiqueta}' debe estar entre ${min} y ${max}${esquema.unidad ? " " + esquema.unidad : ""}.`,
          });
        } else {
          advertenciasRango.push({
            variable: nombreVar,
            valor,
            rangoEsperado: `${min} a ${max}${esquema.unidad ? " " + esquema.unidad : ""}`,
            confirmada: confirmados.has(nombreVar),
            mensaje: `El valor ${valor} en '${esquema.etiqueta}' está fuera del rango habitual (${min}-${max}). Requiere confirmación explícita.`,
          });
        }
      }
    }
  }

  // 4. Validaciones clínicas cruzadas bloqueantes (TAS > TAD)
  const tas = obtenerNumero(datos.tension_sistolica);
  const tad = obtenerNumero(datos.tension_diastolica);
  if (
    (pantalla.variablesEntrada.includes("tension_sistolica") ||
      pantalla.variablesEntrada.includes("tension_diastolica")) &&
    tas !== null &&
    tad !== null &&
    tas <= tad
  ) {
    errores.push({
      variable: "tension_sistolica",
      codigo: "TAS_MENOR_IGUAL_TAD",
      mensaje: `La tensión arterial sistólica (${tas} mmHg) debe ser estrictamente mayor que la diastólica (${tad} mmHg).`,
    });
  }

  // 5. Advertencias clínicas de edad gestacional para auscultación FCF en P21
  if (
    pantallaActual === "P21" &&
    obtenerNumero(datos.fcf_lpm) !== null &&
    variablesDerivadas.eg_semanas !== null
  ) {
    if (datos.metodo_auscultacion_fcf === "Pinard" && variablesDerivadas.eg_semanas < 18) {
      advertenciasRango.push({
        variable: "fcf_lpm",
        valor: datos.fcf_lpm,
        rangoEsperado: "EG >= 18 semanas para Pinard",
        confirmada: confirmados.has("fcf_lpm"),
        mensaje: `Se registró FCF con estetoscopio de Pinard en EG ${variablesDerivadas.eg_formato ?? ""} (<18 sem). Verificar método.`,
      });
    } else if (datos.metodo_auscultacion_fcf === "Doppler" && variablesDerivadas.eg_semanas < 13) {
      advertenciasRango.push({
        variable: "fcf_lpm",
        valor: datos.fcf_lpm,
        rangoEsperado: "EG >= 13 semanas para Doppler",
        confirmada: confirmados.has("fcf_lpm"),
        mensaje: `Se registró FCF con Doppler en EG ${variablesDerivadas.eg_formato ?? ""} (<13 sem). Verificar método.`,
      });
    }
  }

  const haySinConfirmar = advertenciasRango.some((a) => !a.confirmada);
  const bloqueadoPorConfirmacion = Boolean(opciones.requerirConfirmacionRango) && haySinConfirmar;

  return {
    valido: errores.length === 0 && !bloqueadoPorConfirmacion,
    requiereConfirmacion: haySinConfirmar,
    errores,
    advertenciasRango,
  };
}

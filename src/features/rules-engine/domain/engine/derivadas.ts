/**
 * Pure clinical derived variable calculators and declarative AST condition
 * evaluators for the Control Prenatal (CPN) Rule Engine.
 *
 * @author Arquitectura Software CPN
 * @version 1.0.0
 */

import type {
  AlertaEmitida,
  Condicion,
  ConjuntoReglas,
  DatosClinicos,
  Operador,
  TrazaCondicion,
  VariablesDerivadas,
} from "./tipos";

const MS_POR_DIA = 86_400_000;
const REGEX_FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Parsea una fecha ISO (YYYY-MM-DD) en UTC puro para evitar desfases de zona horaria. */
export function parsearFechaIsoUtc(fecha: unknown): Date | null {
  if (typeof fecha !== "string" || !REGEX_FECHA_ISO.test(fecha)) {
    return null;
  }
  const [anioStr, mesStr, diaStr] = fecha.split("-");
  const anio = Number(anioStr);
  const mes = Number(mesStr);
  const dia = Number(diaStr);
  const dt = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== anio ||
    dt.getUTCMonth() !== mes - 1 ||
    dt.getUTCDate() !== dia
  ) {
    return null;
  }
  return dt;
}

export function formatearFechaIsoUtc(dt: Date): string {
  const y = String(dt.getUTCFullYear()).padStart(4, "0");
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function fechaHoyIso(fechaReferencia?: string): string {
  if (fechaReferencia && parsearFechaIsoUtc(fechaReferencia) !== null) {
    return fechaReferencia;
  }
  const ahora = new Date();
  return formatearFechaIsoUtc(
    new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()))
  );
}

export function esVacio(valor: unknown): boolean {
  if (valor === null || valor === undefined || valor === "") {
    return true;
  }
  if (Array.isArray(valor) && valor.length === 0) {
    return true;
  }
  return false;
}

export function obtenerNumero(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return valor;
  }
  return null;
}

function diferenciaDiasUtc(fechaFin: Date, fechaInicio: Date): number {
  return Math.floor((fechaFin.getTime() - fechaInicio.getTime()) / MS_POR_DIA);
}

function sumarDiasUtc(fecha: Date, dias: number): Date {
  return new Date(fecha.getTime() + dias * MS_POR_DIA);
}

/** Calcula años cumplidos entre fecha de nacimiento y fecha de consulta. */
export function calcularEdadMaterna(
  fechaNacimiento: unknown,
  fechaConsulta: unknown
): number | null {
  const nac = parsearFechaIsoUtc(fechaNacimiento);
  const cons = parsearFechaIsoUtc(fechaConsulta);
  if (nac === null || cons === null) {
    return null;
  }
  let edad = cons.getUTCFullYear() - nac.getUTCFullYear();
  const diffMes = cons.getUTCMonth() - nac.getUTCMonth();
  if (diffMes < 0 || (diffMes === 0 && cons.getUTCDate() < nac.getUTCDate())) {
    edad -= 1;
  }
  return edad;
}

/**
 * Calcula las 22 variables clínicas derivadas como función pura:
 * edad materna, datación de EG/FPP/fuente/trimestre (prevalencia FUM vs eco <14 sem),
 * IMC adulto, nuliparidad/meta de controles, riesgo obstétrico, zonas endémicas DANE,
 * transaminasas, factores EGB, conteo de alertas acumuladas y próxima cita.
 */
export function calcularVariablesDerivadas(
  datos: DatosClinicos,
  conjuntoReglas: ConjuntoReglas,
  alertasPrevias: readonly AlertaEmitida[] = [],
  fechaReferencia?: string
): VariablesDerivadas {
  const fechaConsultaStr =
    typeof datos.fecha_consulta === "string" && parsearFechaIsoUtc(datos.fecha_consulta) !== null
      ? datos.fecha_consulta
      : fechaHoyIso(fechaReferencia);
  const fechaConsultaDt = parsearFechaIsoUtc(fechaConsultaStr);

  const edadMaterna = calcularEdadMaterna(datos.fecha_nacimiento, fechaConsultaStr);
  const edadMaternaRiesgo =
    edadMaterna === null ? null : edadMaterna < 17 || edadMaterna >= 35;

  // Cálculo de EG por FUM (regla de Naegele: +280 días)
  const fumDt = parsearFechaIsoUtc(datos.fum);
  let egFumDias: number | null = null;
  let fppFum: string | null = null;
  if (fumDt !== null && fechaConsultaDt !== null) {
    const diff = diferenciaDiasUtc(fechaConsultaDt, fumDt);
    if (diff >= 0) {
      egFumDias = diff;
      fppFum = formatearFechaIsoUtc(sumarDiasUtc(fumDt, 280));
    }
  }

  // Cálculo de EG por ecografía de datación
  const ecoDt = parsearFechaIsoUtc(datos.fecha_ecografia_datacion);
  const ecoSem = obtenerNumero(datos.eg_eco_semanas);
  const ecoDias = obtenerNumero(datos.eg_eco_dias);
  let egEcoActualDias: number | null = null;
  let fppEco: string | null = null;
  if (ecoDt !== null && fechaConsultaDt !== null && ecoSem !== null && ecoDias !== null) {
    const egAlMomentoEco = ecoSem * 7 + ecoDias;
    const diasTranscurridos = diferenciaDiasUtc(fechaConsultaDt, ecoDt);
    if (diasTranscurridos >= 0) {
      egEcoActualDias = egAlMomentoEco + diasTranscurridos;
      fppEco = formatearFechaIsoUtc(sumarDiasUtc(ecoDt, 280 - egAlMomentoEco));
    }
  }

  // Selección de fuente oficial de EG según confiabilidad de FUM y discrepancia >7 días en eco <14 sem
  let egTotalDias: number | null = null;
  let fpp: string | null = null;
  let fuenteEg: "Ecografia" | "FUM" | null = null;

  if (egEcoActualDias !== null && egFumDias !== null) {
    const fumNoConfiable = datos.fum_confiable === false;
    const discrepanciaEcoTemprana =
      ecoSem !== null && ecoSem < 14 && Math.abs(egEcoActualDias - egFumDias) > 7;
    if (fumNoConfiable || discrepanciaEcoTemprana) {
      egTotalDias = egEcoActualDias;
      fpp = fppEco;
      fuenteEg = "Ecografia";
    } else {
      egTotalDias = egFumDias;
      fpp = fppFum;
      fuenteEg = "FUM";
    }
  } else if (egEcoActualDias !== null) {
    egTotalDias = egEcoActualDias;
    fpp = fppEco;
    fuenteEg = "Ecografia";
  } else if (egFumDias !== null) {
    egTotalDias = egFumDias;
    fpp = fppFum;
    fuenteEg = "FUM";
  }

  const egSemanas = egTotalDias === null ? null : Math.floor(egTotalDias / 7);
  const egDias = egTotalDias === null ? null : egTotalDias % 7;
  const egFormato = egSemanas === null || egDias === null ? null : `${egSemanas}+${egDias}`;

  let trimestre: 1 | 2 | 3 | null = null;
  if (egTotalDias !== null) {
    // 13+6 = 97 días; 14+0 a 28+6 = 98 a 202 días; >=29+0 = >=203 días
    if (egTotalDias <= 97) {
      trimestre = 1;
    } else if (egTotalDias <= 202) {
      trimestre = 2;
    } else {
      trimestre = 3;
    }
  }

  const egMayorIgual20 = egSemanas === null ? null : egSemanas >= 20;

  // Cálculo de IMC (aviso ÁMBAR de curva de Atalah manejado de forma declarativa en reglas)
  const peso = obtenerNumero(datos.peso_kg);
  const talla = obtenerNumero(datos.talla_cm);
  let imc: number | null = null;
  let clasificacionImcAdulto: "Bajo peso" | "Normal" | "Sobrepeso" | "Obesidad" | null = null;
  if (peso !== null && talla !== null && peso > 0 && talla > 0) {
    const tallaM = talla / 100;
    imc = Math.round((peso / (tallaM * tallaM)) * 10) / 10;
    if (imc < 18.5) {
      clasificacionImcAdulto = "Bajo peso";
    } else if (imc < 25.0) {
      clasificacionImcAdulto = "Normal";
    } else if (imc < 30.0) {
      clasificacionImcAdulto = "Sobrepeso";
    } else {
      clasificacionImcAdulto = "Obesidad";
    }
  }

  // Paridad y meta de controles
  const partos = obtenerNumero(datos.partos);
  const cesareas = obtenerNumero(datos.cesareas);
  const esNulipara =
    partos !== null && cesareas !== null ? partos + cesareas === 0 : null;
  const metaControles: 7 | 10 | null =
    esNulipara === null ? null : esNulipara ? 10 : 7;

  // Factores de riesgo obstétrico
  const enfCronica = Array.isArray(datos.enfermedad_cronica) ? datos.enfermedad_cronica : null;
  const antAdv = Array.isArray(datos.antecedentes_obstetricos_adversos)
    ? datos.antecedentes_obstetricos_adversos
    : null;
  const complGest = Array.isArray(datos.complicaciones_gestacion)
    ? datos.complicaciones_gestacion
    : null;

  const tieneEnfCronica = enfCronica !== null && enfCronica.some((x) => x !== "Ninguna");
  const tieneAntAdv = antAdv !== null && antAdv.some((x) => x !== "Ninguno");
  const tieneComplGest = complGest !== null && complGest.some((x) => x !== "Ninguna");

  // Matriz ampliada de riesgo (v1.1.0, flujo Control prenatal.pdf, AMB-19): un solo criterio basta
  const puntajeBiopsicosocial = obtenerNumero(datos.puntaje_biopsicosocial);
  const factoresPsicosociales = Array.isArray(datos.factores_psicosociales_mayores)
    ? datos.factores_psicosociales_mayores
    : null;
  const abortos = obtenerNumero(datos.abortos);
  const intervaloIntergenesico = obtenerNumero(datos.intervalo_intergenesico_meses);
  const hemoglobina = obtenerNumero(datos.hemoglobina);

  const tieneFactorPsicosocial =
    factoresPsicosociales !== null && factoresPsicosociales.some((x) => x !== "Ninguno");
  const riesgoAmpliado =
    (puntajeBiopsicosocial !== null && puntajeBiopsicosocial >= 3) ||
    tieneFactorPsicosocial ||
    (partos !== null && partos >= 5) ||
    (cesareas !== null && cesareas >= 2) ||
    (abortos !== null && abortos >= 2) ||
    (intervaloIntergenesico !== null && intervaloIntergenesico < 18) ||
    (imc !== null && imc >= 30) ||
    (hemoglobina !== null && hemoglobina < 10);

  const hayAlgunRiesgo =
    edadMaternaRiesgo === true ||
    tieneEnfCronica ||
    tieneAntAdv ||
    tieneComplGest ||
    datos.embarazo_multiple === true ||
    datos.condiciones_sociales_riesgo === true ||
    riesgoAmpliado;

  const riesgoEvaluado =
    enfCronica !== null ||
    antAdv !== null ||
    complGest !== null ||
    typeof datos.embarazo_multiple === "boolean" ||
    typeof datos.condiciones_sociales_riesgo === "boolean" ||
    puntajeBiopsicosocial !== null ||
    factoresPsicosociales !== null;

  const tieneFactorRiesgoObstetrico: boolean | null = hayAlgunRiesgo
    ? true
    : riesgoEvaluado
      ? false
      : null;

  // Zonas endémicas (DANE + sobrescritura manual opcional)
  const muni = conjuntoReglas.catalogos.municipiosDane.find(
    (m) => m.codigo === datos.municipio_dane
  );
  const zonaEndemicaMalaria =
    typeof datos.malaria_zona_endemica_manual === "boolean"
      ? datos.malaria_zona_endemica_manual
      : (muni?.endemicoMalaria ?? false);
  const zonaEndemicaChagas =
    typeof datos.chagas_zona_endemica_manual === "boolean"
      ? datos.chagas_zona_endemica_manual
      : (muni?.endemicoChagas ?? false);

  // Transaminasas elevadas (>40 U/L orientativo)
  const alt = obtenerNumero(datos.alt_ul);
  const ast = obtenerNumero(datos.ast_ul);
  const transaminasasElevadas = (alt !== null && alt > 40) || (ast !== null && ast > 40);

  // Factores de riesgo intraparto EGB
  const egbFactores = Array.isArray(datos.egb_factores_riesgo) ? datos.egb_factores_riesgo : [];
  const egbFactoresPresentes = egbFactores.some((f) => f !== "Ninguno");

  // Conteo de alertas acumuladas (excluye alertas generadas por P24 para idempotencia)
  const alertasNoConsolidador = alertasPrevias.filter((a) => a.pantalla !== "P24");
  const conteoAlertasCriticas = alertasNoConsolidador.filter(
    (a) => a.severidad === "critica"
  ).length;
  const conteoAlertasAltas = alertasNoConsolidador.filter((a) => a.severidad === "alta").length;

  // Próxima cita en Bajo Riesgo (+4 sem si <32, +2 sem si >=32; null en Alto Riesgo)
  let proximaCitaSemanas: 2 | 4 | null = null;
  const esAltoRiesgoGlobal =
    tieneFactorRiesgoObstetrico === true || conteoAlertasCriticas > 0 || conteoAlertasAltas > 0;
  if (!esAltoRiesgoGlobal && egSemanas !== null) {
    proximaCitaSemanas = egSemanas >= 32 ? 2 : 4;
  }

  return {
    edad_materna: edadMaterna,
    eg_total_dias: egTotalDias,
    eg_semanas: egSemanas,
    eg_dias: egDias,
    eg_formato: egFormato,
    fpp,
    fuente_eg: fuenteEg,
    trimestre,
    eg_mayor_igual_20: egMayorIgual20,
    imc,
    clasificacion_imc_adulto: clasificacionImcAdulto,
    es_nulipara: esNulipara,
    meta_controles: metaControles,
    edad_materna_riesgo: edadMaternaRiesgo,
    tiene_factor_riesgo_obstetrico: tieneFactorRiesgoObstetrico,
    zona_endemica_malaria: zonaEndemicaMalaria,
    zona_endemica_chagas: zonaEndemicaChagas,
    transaminasas_elevadas: transaminasasElevadas,
    egb_factores_riesgo_presentes: egbFactoresPresentes,
    proxima_cita_semanas: proximaCitaSemanas,
    conteo_alertas_criticas: conteoAlertasCriticas,
    conteo_alertas_altas: conteoAlertasAltas,
  };
}

/** Evalúa un operador atómico de forma segura y estricta (null nunca satisface <, <=, >, >=, between). */
export function evaluarOperador(
  actual: unknown,
  operador: Operador,
  esperado: unknown
): boolean {
  switch (operador) {
    case "is null":
      return esVacio(actual);
    case "not null":
      return !esVacio(actual);
    case "==":
      return actual === esperado;
    case "!=":
      return actual !== esperado;
    case "<": {
      const a = obtenerNumero(actual);
      const b = obtenerNumero(esperado);
      return a !== null && b !== null && a < b;
    }
    case "<=": {
      const a = obtenerNumero(actual);
      const b = obtenerNumero(esperado);
      return a !== null && b !== null && a <= b;
    }
    case ">": {
      const a = obtenerNumero(actual);
      const b = obtenerNumero(esperado);
      return a !== null && b !== null && a > b;
    }
    case ">=": {
      const a = obtenerNumero(actual);
      const b = obtenerNumero(esperado);
      return a !== null && b !== null && a >= b;
    }
    case "in": {
      if (!Array.isArray(esperado)) {
        return false;
      }
      if (Array.isArray(actual)) {
        return actual.some((item) => esperado.includes(item));
      }
      return esperado.includes(actual);
    }
    case "not in": {
      if (!Array.isArray(esperado)) {
        return false;
      }
      if (Array.isArray(actual)) {
        return actual.every((item) => !esperado.includes(item));
      }
      return !esperado.includes(actual);
    }
    case "between": {
      const a = obtenerNumero(actual);
      if (a === null || !Array.isArray(esperado) || esperado.length !== 2) {
        return false;
      }
      const min = obtenerNumero(esperado[0]);
      const max = obtenerNumero(esperado[1]);
      return min !== null && max !== null && a >= min && a <= max;
    }
  }
}

/** Evalúa recursivamente un árbol de condiciones (all / any / not / atómica) con trazabilidad completa. */
export function evaluarCondicion(
  condicion: Condicion,
  contexto: Readonly<Record<string, unknown>>
): { readonly cumple: boolean; readonly trazas: readonly TrazaCondicion[] } {
  if ("all" in condicion) {
    const trazas: TrazaCondicion[] = [];
    let cumple = true;
    for (const sub of condicion.all) {
      const res = evaluarCondicion(sub, contexto);
      trazas.push(...res.trazas);
      if (!res.cumple) {
        cumple = false;
      }
    }
    return { cumple, trazas };
  }
  if ("any" in condicion) {
    const trazas: TrazaCondicion[] = [];
    let cumple = false;
    for (const sub of condicion.any) {
      const res = evaluarCondicion(sub, contexto);
      trazas.push(...res.trazas);
      if (res.cumple) {
        cumple = true;
      }
    }
    return { cumple, trazas };
  }
  if ("not" in condicion) {
    const res = evaluarCondicion(condicion.not, contexto);
    return { cumple: !res.cumple, trazas: res.trazas };
  }

  const valorActual = contexto[condicion.var];
  const cumple = evaluarOperador(valorActual, condicion.op, condicion.valor);
  return {
    cumple,
    trazas: [
      {
        variable: condicion.var,
        operador: condicion.op,
        valorEsperado: condicion.valor ?? null,
        valorActual: valorActual ?? null,
        cumple,
      },
    ],
  };
}

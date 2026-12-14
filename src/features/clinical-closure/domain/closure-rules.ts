/**
 * Pure domain rules for prenatal visit closure (P25), next appointment spacing,
 * birth weight validation (300-6000 g non-blocking), and offline pseudonymized
 * document generation (TARJETA_ALARMAS and RESUMEN_REMISION).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

const MIN_BIRTH_WEIGHT_G = 300;
const MAX_BIRTH_WEIGHT_G = 6000;

export type BirthWeightValidation =
  | { readonly ok: false; readonly code: 'INVALID_WEIGHT' }
  | { readonly ok: true; readonly weightGrams: number; readonly requiresConfirmation: boolean };

export type AlarmCardInput = {
  readonly codigoCorto: string;
  readonly closedAtIso: string;
  readonly proximaCitaFechaIso: string;
  readonly proximaCitaSemanas: 2 | 4;
  readonly conductas: readonly string[];
};

export type ReferralSummaryInput = {
  readonly codigoCorto: string;
  readonly generatedAtIso: string;
  readonly egTexto: string;
  readonly fpp: string | null;
  readonly riesgoGlobal: 'CRITICO' | 'ALTO' | 'BAJO';
  readonly rulesVersion: string;
  readonly alertas: readonly { readonly gravedad: string; readonly texto: string }[];
  readonly remisiones: readonly { readonly destinoTxt: string; readonly urgencia: string; readonly motivo: string }[];
  readonly sivigilaPendientes: readonly { readonly condicion: string; readonly estado: string }[];
};

export const computeNextAppointmentWeeks = (input: {
  readonly egSemanas: number | null;
  readonly hasCriticalOrHighRisk: boolean;
}): 2 | 4 => {
  if (input.hasCriticalOrHighRisk) {
    return 2;
  }
  if (input.egSemanas !== null && input.egSemanas >= 36) {
    return 2;
  }
  return 4;
};

export const computeNextAppointmentDateIso = (
  referenceDateIso: string,
  weeks: 2 | 4,
): string => {
  const base = new Date(`${referenceDateIso.slice(0, 10)}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + weeks * 7);
  return base.toISOString().slice(0, 10);
};

export const validateBirthWeight = (weightGrams: number | null | undefined): BirthWeightValidation => {
  if (
    typeof weightGrams !== 'number' ||
    !Number.isFinite(weightGrams) ||
    !Number.isInteger(weightGrams) ||
    weightGrams <= 0
  ) {
    return { ok: false, code: 'INVALID_WEIGHT' };
  }
  return {
    ok: true,
    weightGrams,
    requiresConfirmation: weightGrams < MIN_BIRTH_WEIGHT_G || weightGrams > MAX_BIRTH_WEIGHT_G,
  };
};

export const buildAlarmCardDocument = (input: AlarmCardInput): string => {
  const lines = [
    '=== TARJETA DE SIGNOS DE ALARMA — CONTROL PRENATAL (FVL) ===',
    `Codigo gestante: ${input.codigoCorto}`,
    `Fecha de atencion: ${input.closedAtIso.slice(0, 10)}`,
    `Proxima cita sugerida: ${input.proximaCitaFechaIso} (en ${input.proximaCitaSemanas} semanas)`,
    '',
    'ACUDA DE INMEDIATO A URGENCIAS SI PRESENTA:',
    '- Dolor de cabeza intenso, vision borrosa, luces o zumbido en oidos.',
    '- Dolor fuerte en la boca del estomago o hinchazon subita de cara y manos.',
    '- Sangrado vaginal, salida de liquido o fiebre >= 38 C.',
    '- Disminucion marcada o ausencia de movimientos fetales.',
    '- Contracciones dolorosas frecuentes antes de las 37 semanas.',
    '',
    'CONDUCTAS ACORDADAS:',
    ...(input.conductas.length > 0
      ? input.conductas.map((c) => `- ${c}`)
      : ['- Continuar suplementacion y controles prenatales programados.']),
  ];
  return lines.join('\n');
};

export const buildReferralSummaryDocument = (input: ReferralSummaryInput): string => {
  const lines = [
    '=== RESUMEN DE REMISION SEUDONIMIZADO — HOSPITAL PADRINO (FVL) ===',
    `Codigo gestante: ${input.codigoCorto}`,
    `Generado: ${input.generatedAtIso}`,
    `Edad gestacional: ${input.egTexto} | FPP: ${input.fpp ?? 'No datada'}`,
    `Clasificacion de riesgo: ${input.riesgoGlobal} | Motor de reglas: ${input.rulesVersion}`,
    '',
    'ALERTAS CLINICAS:',
    ...(input.alertas.length > 0
      ? input.alertas.map((a) => `- [${a.gravedad.toUpperCase()}] ${a.texto}`)
      : ['- Sin alertas activas.']),
    '',
    'REMISIONES INDICADAS:',
    ...(input.remisiones.length > 0
      ? input.remisiones.map((r) => `- (${r.urgencia.toUpperCase()}) ${r.destinoTxt}: ${r.motivo}`)
      : ['- Sin remisiones activas.']),
    '',
    'NOTIFICACIONES SIVIGILA:',
    ...(input.sivigilaPendientes.length > 0
      ? input.sivigilaPendientes.map((s) => `- ${s.condicion} (${s.estado})`)
      : ['- Sin eventos SIVIGILA pendientes.']),
  ];
  return lines.join('\n');
};

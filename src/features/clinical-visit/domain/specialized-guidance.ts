/**
 * Pure domain projections for specialized CPN screens (P13 ACM, P14-P22):
 * DANE endemicity precalculation (Chagas/Malaria), fetal wellbeing gestational
 * eligibility (AU/FCF/breech), universal conducts, and clinical highlights.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { SemanticTone } from '../../../core/theme';
import type {
  ConjuntoReglas,
  DatosClinicos,
  VariablesDerivadas,
} from '../../rules-engine/domain/engine/tipos';

export type EndemicityContext = {
  readonly municipioCodigo: string | null;
  readonly municipioNombre: string | null;
  readonly endemicoChagas: boolean;
  readonly endemicoMalaria: boolean;
  readonly origen: 'CATALOGO_DANE' | 'MANUAL' | 'NO_ENDEMICO';
};

export type FetalWellbeingEligibility = {
  readonly auAplica: boolean;
  readonly fcfDopplerAplica: boolean;
  readonly fcfPinardAplica: boolean;
  readonly presentacionPodalicaCritica: boolean;
};

export type SpecializedGuidanceBadge = {
  readonly tone: SemanticTone;
  readonly label: string;
};

export type SpecializedClinicalGuidance = {
  readonly title: string;
  readonly badges: readonly SpecializedGuidanceBadge[];
  readonly highlights: readonly string[];
};

export const UNIVERSAL_CONDUCTS: readonly string[] = [
  'Educacion en signos de alarma obstetricos y consulta inmediata a urgencias.',
  'Alimentacion segura, hidratacion adecuada y lavado de manos para prevencion de infecciones.',
  'Consejeria en lactancia materna exclusiva y preparacion para el parto institucional.',
  'Evitar automedicacion, alcohol, tabaco y exposicion a toxicos ambientales.',
];

export const resolveEndemicityContext = (
  municipioCodigo: string | null | undefined,
  reglas: ConjuntoReglas,
  datos: DatosClinicos = {},
): EndemicityContext => {
  const normalized = municipioCodigo?.trim() || null;
  const entry = normalized
    ? reglas.catalogos.municipiosDane.find((m) => m.codigo === normalized)
    : undefined;

  const manualChagas = datos.chagas_zona_endemica_manual === true;
  const manualMalaria = datos.malaria_zona_endemica_manual === true;

  if (entry) {
    return {
      municipioCodigo: entry.codigo,
      municipioNombre: `${entry.nombre} (${entry.departamento})`,
      endemicoChagas: entry.endemicoChagas || manualChagas,
      endemicoMalaria: entry.endemicoMalaria || manualMalaria,
      origen: entry.endemicoChagas || entry.endemicoMalaria ? 'CATALOGO_DANE' : manualChagas || manualMalaria ? 'MANUAL' : 'NO_ENDEMICO',
    };
  }

  return {
    municipioCodigo: normalized,
    municipioNombre: null,
    endemicoChagas: manualChagas,
    endemicoMalaria: manualMalaria,
    origen: manualChagas || manualMalaria ? 'MANUAL' : 'NO_ENDEMICO',
  };
};

export const computeFetalWellbeingEligibility = (
  egSemanas: number | null | undefined,
  presentacionFetal?: unknown,
): FetalWellbeingEligibility => {
  const weeks = typeof egSemanas === 'number' && Number.isFinite(egSemanas) ? egSemanas : 0;
  const isBreech =
    typeof presentacionFetal === 'string' &&
    presentacionFetal.toLowerCase().includes('pod');

  return {
    auAplica: weeks >= 20,
    fcfDopplerAplica: weeks >= 13,
    fcfPinardAplica: weeks >= 18,
    presentacionPodalicaCritica: weeks >= 36 && isBreech,
  };
};

export const buildSpecializedGuidance = (input: {
  readonly screenId: string;
  readonly datos: DatosClinicos;
  readonly derivadas: VariablesDerivadas;
  readonly reglas: ConjuntoReglas;
}): SpecializedClinicalGuidance | null => {
  const { screenId, datos, derivadas, reglas } = input;

  if (screenId === 'P13') {
    const acm = typeof datos.doppler_acm_mom === 'number' ? datos.doppler_acm_mom : null;
    const badges: SpecializedGuidanceBadge[] = [];
    if (acm !== null && acm >= 1.5) {
      badges.push({
        tone: 'critical',
        label: `Doppler ACM ${acm.toFixed(2)} MoM (>= 1.5): Sospecha anemia fetal severa`,
      });
    } else if (datos.coombs_indirecto === 'Positivo' || datos.coombs_titulo_alto === true) {
      badges.push({
        tone: 'warning',
        label: 'Coombs positivo/titulo alto: Indicar Doppler ACM seriado',
      });
    }
    if (badges.length === 0) {
      return null;
    }
    return {
      title: 'Seguimiento de isoinmunizacion y Doppler ACM',
      badges,
      highlights: [
        'Doppler ACM >= 1.5 MoM exige remision prioritaria a Medicina Materno-Fetal (Hospital Padrino).',
      ],
    };
  }

  if (screenId === 'P14') {
    const badges: SpecializedGuidanceBadge[] = [
      { tone: 'info', label: 'Tamizaje TORCH dirigido (Toxo / Rubeola / CMV)' },
    ];
    if (datos.cmv_indicacion === true) {
      badges.push({ tone: 'warning', label: 'CMV dirigido activo por indicacion clinica' });
    }
    return {
      title: 'Infecciones congenitas (P14)',
      badges,
      highlights: [
        'Rubeola susceptible: diferir vacunacion hasta el posparto (virus vivo contraindicado en gestacion).',
        'CMV no se tamiza de rutina; solo ante hallazgo ecografico o contacto de riesgo.',
      ],
    };
  }

  if (screenId === 'P15') {
    const muni =
      typeof datos.municipio_dane === 'string' ? datos.municipio_dane : null;
    const ctx = resolveEndemicityContext(muni, reglas, datos);
    const badges: SpecializedGuidanceBadge[] = [];
    if (ctx.endemicoChagas) {
      badges.push({ tone: 'warning', label: 'Zona endemica de Chagas (tamizaje indicado)' });
    }
    if (ctx.endemicoMalaria) {
      badges.push({ tone: 'warning', label: 'Zona endemica de Malaria (gota gruesa/PDR)' });
    }
    if (datos.malaria_signos_gravedad === true) {
      badges.push({ tone: 'critical', label: 'Malaria con signos de gravedad — Remision inmediata' });
    }
    if (badges.length === 0) {
      badges.push({ tone: 'success', label: 'Municipio sin endemia DANE precargada' });
    }
    return {
      title: ctx.municipioNombre
        ? `Endemia DANE: ${ctx.municipioNombre}`
        : 'Chagas, Malaria y Desparasitacion',
      badges,
      highlights: [
        'Desparasitacion con albendazol/mebendazol unicamente a partir del 2.o trimestre si esta indicada.',
      ],
    };
  }

  if (screenId === 'P16') {
    const hbvDna = typeof datos.hbv_dna === 'number' ? datos.hbv_dna : null;
    const badges: SpecializedGuidanceBadge[] = [];
    if (hbvDna !== null && hbvDna >= 200_000) {
      badges.push({
        tone: 'critical',
        label: 'HBV-DNA >= 200.000 UI/mL: Tenofovir 3T + inmunoprofilaxis neonatal',
      });
    } else {
      badges.push({ tone: 'info', label: 'Hepatitis B y Conductas Universales' });
    }
    if (derivadas.transaminasas_elevadas) {
      badges.push({ tone: 'warning', label: 'Transaminasas elevadas — Evaluar compromiso hepatico' });
    }
    return {
      title: 'Hepatitis B y Conductas Universales',
      badges,
      highlights: UNIVERSAL_CONDUCTS,
    };
  }

  if (screenId === 'P17') {
    const badges: SpecializedGuidanceBadge[] = [
      {
        tone: derivadas.eg_mayor_igual_20 ? 'warning' : 'info',
        label: derivadas.eg_mayor_igual_20
          ? 'EG >= 20 sem: Vigilar HTA gestacional / Preeclampsia'
          : 'EG < 20 sem: Evaluar HTA cronica y profilaxis ASA/Calcio',
      },
    ];
    if (datos.vph_16_18 === true || datos.vph_adn === 'Positivo') {
      badges.push({
        tone: 'warning',
        label: 'Tamizaje VPH/Citologia alterado: Valorar colposcopia sin biopsia innecesaria',
      });
    }
    return {
      title: 'HTA, Preeclampsia y Tamizaje Cervical (VPH)',
      badges,
      highlights: [
        'PA >= 160/110 mmHg o signos premonitorios activan alerta roja y remision inmediata a Hospital Padrino.',
        'Tamizaje cervical (citologia/VPH-ADN) complementario segun edad y antecedente.',
      ],
    };
  }

  if (screenId === 'P18') {
    return {
      title: 'Suplementacion con Micronutrientes',
      badges: [
        {
          tone: datos.factores_riesgo_dtn === true ? 'warning' : 'success',
          label:
            datos.factores_riesgo_dtn === true
              ? 'Alto riesgo DTN: Acido folico 4 mg/dia'
              : 'Riesgo estandar: Acido folico 0.4 mg/dia + Calcio + Hierro',
        },
      ],
      highlights: [
        'Calcio 1.200 mg/dia desde semana 14 para prevencion de preeclampsia; hierro elemental segun hemoglobina.',
      ],
    };
  }

  if (screenId === 'P19') {
    const cervicometria =
      typeof datos.eco_cervicometria_mm === 'number' ? datos.eco_cervicometria_mm : null;
    const percentil =
      typeof datos.eco_pfe_percentil === 'number' ? datos.eco_pfe_percentil : null;
    const badges: SpecializedGuidanceBadge[] = [];
    if (cervicometria !== null && cervicometria < 25) {
      badges.push({
        tone: 'critical',
        label: `Cervicometria ${cervicometria} mm (< 25 mm): Riesgo de parto pretermino`,
      });
    }
    if (percentil !== null && percentil < 10) {
      badges.push({
        tone: 'critical',
        label: `PFE percentil ${percentil} (< P10): Sospecha de RCIU`,
      });
    }
    if (badges.length === 0) {
      badges.push({ tone: 'info', label: 'Seguimiento ecografico por trimestre (1T / 2T / 3T)' });
    }
    return {
      title: 'Ecografias obstetricas',
      badges,
      highlights: [
        'Cervicometria < 25 mm o PFE < P10 requieren derivacion prioritaria a alto riesgo obstetrico.',
      ],
    };
  }

  if (screenId === 'P20') {
    const badges: SpecializedGuidanceBadge[] = [];
    if (datos.vacuna_virus_vivo_solicitada === true) {
      badges.push({
        tone: 'critical',
        label: 'CONTRAINDICACION: Vacunas de virus vivos prohibidas durante la gestacion',
      });
    } else {
      badges.push({ tone: 'success', label: 'Esquema seguro: Influenza, Tdap (>=26 s) y VRS (32-36 s)' });
    }
    return {
      title: 'Vacunacion materna y contraindicaciones',
      badges,
      highlights: [
        'Influenza en cualquier trimestre; Tdap desde semana 26; VRS entre semanas 32 y 36.',
      ],
    };
  }

  if (screenId === 'P21') {
    const elig = computeFetalWellbeingEligibility(derivadas.eg_semanas, datos.presentacion_fetal);
    const badges: SpecializedGuidanceBadge[] = [
      {
        tone: elig.auAplica ? 'success' : 'info',
        label: elig.auAplica ? 'AU aplica (EG >= 20 s)' : 'AU no obligatoria (EG < 20 s)',
      },
      {
        tone: elig.fcfDopplerAplica ? 'success' : 'info',
        label: elig.fcfPinardAplica
          ? 'FCF: Doppler (>=13 s) o Pinard (>=18 s)'
          : elig.fcfDopplerAplica
            ? 'FCF: Solo Doppler (>=13 s)'
            : 'FCF aun no auscultable (<13 s)',
      },
    ];
    if (elig.presentacionPodalicaCritica) {
      badges.push({
        tone: 'critical',
        label: 'Presentacion podalica >= 36 sem: Remision para plan de parto',
      });
    }
    return {
      title: 'Bienestar fetal y preparacion para el parto',
      badges,
      highlights: [
        'Evaluar movimientos fetales, CTG prenatal (Normal/Anormal) y presentacion fetal a termino.',
      ],
    };
  }

  if (screenId === 'P22') {
    return {
      title: 'Estreptococo del Grupo B (EGB)',
      badges: [
        {
          tone:
            datos.egb_cultivo === 'Positivo' || derivadas.egb_factores_riesgo_presentes
              ? 'warning'
              : 'info',
          label:
            datos.egb_cultivo === 'Positivo' || derivadas.egb_factores_riesgo_presentes
              ? 'Indicar profilaxis antibiotica intraparto'
              : 'Tamizaje cultivo vaginorrectal (35-37 s)',
        },
      ],
      highlights: [
        'Al finalizar EGB, el flujo continua directamente a Alertas y Remisiones (P24).',
      ],
    };
  }

  return null;
};

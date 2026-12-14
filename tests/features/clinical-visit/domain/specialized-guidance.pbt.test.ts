/**
 * Property-based and unit tests for specialized clinical screens (P13 ACM,
 * P14-P22): DANE endemicity precalculation, P21 gestational eligibility
 * monotonicity, P22 -> P24 skip of excluded P23, and critical triggers.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';

import {
  buildSpecializedGuidance,
  computeFetalWellbeingEligibility,
  resolveEndemicityContext,
  UNIVERSAL_CONDUCTS,
} from '../../../../src/features/clinical-visit/domain/specialized-guidance';
import {
  advanceClinicalStep,
  createClinicalSession,
} from '../../../../src/features/rules-engine/domain/clinical-rule-evaluator';
import type {
  ConjuntoReglas,
  VariablesDerivadas,
} from '../../../../src/features/rules-engine/domain/engine/tipos';
import seedRulesJson from '../../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

const BASE_DERIVADAS: VariablesDerivadas = {
  edad_materna: 28,
  eg_total_dias: 252,
  eg_semanas: 36,
  eg_dias: 0,
  eg_formato: '36s 0d',
  fpp: '2026-07-15',
  fuente_eg: 'FUM',
  trimestre: 3,
  eg_mayor_igual_20: true,
  imc: 25,
  clasificacion_imc_adulto: 'Normal',
  es_nulipara: false,
  meta_controles: 7,
  edad_materna_riesgo: false,
  tiene_factor_riesgo_obstetrico: false,
  zona_endemica_malaria: false,
  zona_endemica_chagas: false,
  transaminasas_elevadas: false,
  egb_factores_riesgo_presentes: false,
  proxima_cita_semanas: 2,
  conteo_alertas_criticas: 0,
  conteo_alertas_altas: 0,
};

describe('specialized-guidance domain (PBT)', () => {
  it('satisfies gestational eligibility monotonicity in P21 for any gestational age (PBT)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 44 }), (weeks) => {
        const elig = computeFetalWellbeingEligibility(weeks, 'Cefalica');
        if (elig.auAplica) {
          expect(elig.fcfPinardAplica).toBe(true);
        }
        if (elig.fcfPinardAplica) {
          expect(elig.fcfDopplerAplica).toBe(true);
        }
        expect(elig.presentacionPodalicaCritica).toBe(false);
      }),
    );

    expect(computeFetalWellbeingEligibility(36, 'Podalica').presentacionPodalicaCritica).toBe(true);
    expect(computeFetalWellbeingEligibility(35, 'Podalica').presentacionPodalicaCritica).toBe(false);
  });

  it('matches DANE catalog endemicity for every embedded municipality and handles unknown codes safely (PBT)', () => {
    for (const muni of SEED_RULES.catalogos.municipiosDane) {
      const ctx = resolveEndemicityContext(muni.codigo, SEED_RULES);
      expect(ctx.endemicoChagas).toBe(muni.endemicoChagas);
      expect(ctx.endemicoMalaria).toBe(muni.endemicoMalaria);
    }

    fc.assert(
      fc.property(fc.string({ maxLength: 10 }), (unknownCode) => {
        const ctx = resolveEndemicityContext(unknownCode, SEED_RULES);
        expect(typeof ctx.endemicoChagas).toBe('boolean');
        expect(typeof ctx.endemicoMalaria).toBe('boolean');
      }),
    );
  });

  it('always transitions P22 -> P24 skipping excluded P23 for every EGB input combination (PBT)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('Negativo', 'Positivo', 'No realizado'),
        fc.boolean(),
        (cultivo, hasRisk) => {
          const base = { ...createClinicalSession(), pantallaActual: 'P22' };
          const { resultado } = advanceClinicalStep(
            base,
            {
              egb_cultivo: cultivo,
              egb_factores_riesgo: hasRisk ? ['Fiebre intraparto'] : [],
            },
            SEED_RULES,
            { omitirValidacion: true },
          );
          expect(resultado.siguientePantalla).toBe('P24');
          expect(resultado.siguientePantalla).not.toBe('P23');
        },
      ),
    );
  });

  it('highlights critical clinical conditions across P13, P16, P19, P20, and P21', () => {
    const p13 = buildSpecializedGuidance({
      screenId: 'P13',
      datos: { doppler_acm_mom: 1.6 },
      derivadas: BASE_DERIVADAS,
      reglas: SEED_RULES,
    });
    expect(p13?.badges.some((b) => b.tone === 'critical')).toBe(true);

    const p16 = buildSpecializedGuidance({
      screenId: 'P16',
      datos: { hbv_dna: 250_000 },
      derivadas: BASE_DERIVADAS,
      reglas: SEED_RULES,
    });
    expect(p16?.badges.some((b) => b.tone === 'critical')).toBe(true);
    expect(p16?.highlights).toEqual(UNIVERSAL_CONDUCTS);

    const p19 = buildSpecializedGuidance({
      screenId: 'P19',
      datos: { eco_cervicometria_mm: 20, eco_pfe_percentil: 5 },
      derivadas: BASE_DERIVADAS,
      reglas: SEED_RULES,
    });
    expect(p19?.badges.filter((b) => b.tone === 'critical')).toHaveLength(2);

    const p20 = buildSpecializedGuidance({
      screenId: 'P20',
      datos: { vacuna_virus_vivo_solicitada: true },
      derivadas: BASE_DERIVADAS,
      reglas: SEED_RULES,
    });
    expect(p20?.badges.some((b) => b.tone === 'critical')).toBe(true);
  });
});

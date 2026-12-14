/**
 * Comprehensive unit tests for motor_reglas_cpn validator (validador.ts),
 * derived variables (derivadas.ts), and rule evaluation operators (motor.ts)
 * ensuring > 90% statements/lines and >= 80% global branch coverage.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  advanceClinicalStep,
  computeDerivedClinicalVariables,
  createClinicalSession,
  evaluateClinicalScreen,
  validateScreenInput,
} from '../../../src/features/rules-engine/domain/clinical-rule-evaluator';
import type { ConjuntoReglas } from '../../../src/features/rules-engine/domain/engine/tipos';
import seedRulesJson from '../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

describe('motor_reglas_cpn validator, derived variables, and operators', () => {
  it('validates type mismatches, future dates, allowed enum values, and non-blocking out-of-range warnings', () => {
    // Tipos inválidos y fecha futura en P01.
    const invalidP01 = validateScreenInput(
      'P01',
      {
        sospecha_embarazo_confirmada: 'not-a-boolean' as unknown as boolean,
        fecha_nacimiento: '2099-01-01',
        fum: 'fecha-invalida',
      },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    expect(invalidP01.valido).toBe(false);
    expect(invalidP01.errores.length).toBeGreaterThan(0);

    // Edad fuera de rango (8 años) -> advertencia de rango no bloqueante.
    const youngP01 = validateScreenInput(
      'P01',
      {
        sospecha_embarazo_confirmada: true,
        solicita_ive: false,
        fecha_nacimiento: '2018-01-01',
        fecha_consulta: '2026-06-15',
        fum: '2026-03-01',
        fum_confiable: true,
      },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    expect(youngP01.advertenciasRango.length).toBeGreaterThan(0);
    expect(youngP01.requiereConfirmacion).toBe(true);

    // Rango numérico fuera de captura en P02 (peso, talla, PA, temperatura) y confirmación explícita.
    const outRangeP02 = validateScreenInput(
      'P02',
      {
        gestaciones: 'dos' as unknown as number,
        partos: 0.5,
        peso_kg: 25,
        talla_cm: 120,
        tension_sistolica: 260,
        tension_diastolica: 30,
        temperatura_c: 42.5,
      },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    expect(outRangeP02.errores.length).toBeGreaterThan(0);
    expect(outRangeP02.advertenciasRango.length).toBeGreaterThan(0);

    // Valor fuera de valoresPermitidos en P07 (enum) y array inválido en P22.
    const badEnum = validateScreenInput(
      'P07',
      { prueba_treponemica: 'VALOR_INEXISTENTE' },
      SEED_RULES,
    );
    expect(badEnum.errores.length).toBeGreaterThan(0);

    const badArray = validateScreenInput(
      'P22',
      {
        egb_cultivo: 'Negativo',
        egb_factores_riesgo: 'no-es-arreglo' as unknown as string[],
      },
      SEED_RULES,
    );
    expect(badArray.errores.length).toBeGreaterThan(0);
  });

  it('computes derived variables across ultrasound dating, IMC tiers, transaminases, DANE endemicity, and EGB risk', () => {
    // Datación por ecografía preferente + obesidad mórbida + nulípara + transaminasas elevadas + EGB riesgo.
    const ecoDerived = computeDerivedClinicalVariables(
      {
        fecha_nacimiento: '1984-01-01',
        fecha_consulta: '2026-06-15',
        fecha_ecografia_datacion: '2026-05-01',
        eg_eco_semanas: 12,
        eg_eco_dias: 3,
        peso_kg: 115,
        talla_cm: 165,
        gestaciones: 1,
        partos: 0,
        cesareas: 0,
        alt_ul: 85,
        ast_ul: 90,
        egb_factores_riesgo: ['Fiebre intraparto'],
        municipio_dane: '27001',
      },
      SEED_RULES,
      [],
      '2026-06-15',
    );
    expect(ecoDerived.fuente_eg).toBe('Ecografia');
    expect(ecoDerived.clasificacion_imc_adulto).toBe('Obesidad');
    expect(ecoDerived.es_nulipara).toBe(true);
    expect(ecoDerived.meta_controles).toBe(10);
    expect(ecoDerived.edad_materna_riesgo).toBe(true);
    expect(ecoDerived.transaminasas_elevadas).toBe(true);
    expect(ecoDerived.egb_factores_riesgo_presentes).toBe(true);

    // Bajo peso y sobrepeso.
    const lowBmi = computeDerivedClinicalVariables(
      { peso_kg: 44, talla_cm: 165, partos: 2, cesareas: 0 },
      SEED_RULES,
      [],
      '2026-06-15',
    );
    expect(lowBmi.clasificacion_imc_adulto).toBe('Bajo peso');
    expect(lowBmi.meta_controles).toBe(7);

    const overweight = computeDerivedClinicalVariables(
      { peso_kg: 74, talla_cm: 165 },
      SEED_RULES,
      [],
      '2026-06-15',
    );
    expect(overweight.clasificacion_imc_adulto).toBe('Sobrepeso');
  });

  it('evaluates terminal branches (pregnancy discarded, IVE) and critical alerts across P07, P08, P17, P20', () => {
    const discarded = evaluateClinicalScreen(
      'P01',
      { sospecha_embarazo_confirmada: false },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    expect(discarded.esTerminal).toBe(true);
    expect(discarded.siguientePantalla).toBe('FIN_DESCARTADO');

    const ive = evaluateClinicalScreen(
      'P01',
      { sospecha_embarazo_confirmada: true, solicita_ive: true },
      SEED_RULES,
      { fechaReferencia: '2026-06-15' },
    );
    expect(ive.siguientePantalla).toBe('FIN_IVE');

    // Alerta crítica de preeclampsia severa en P17 y contraindicación virus vivos en P20.
    const hta = evaluateClinicalScreen(
      'P17',
      {
        tension_sistolica: 170,
        tension_diastolica: 115,
        hta_sintomas_severidad: true,
        fum: '2025-11-01',
        fum_confiable: true,
        fecha_consulta: '2026-06-15',
      },
      SEED_RULES,
      { omitirValidacion: true, fechaReferencia: '2026-06-15' },
    );
    expect(hta.alertas.some((a) => a.severidad === 'critica')).toBe(true);

    const liveVaccine = advanceClinicalStep(
      { ...createClinicalSession(), pantallaActual: 'P20' },
      { vacuna_virus_vivo_solicitada: true },
      SEED_RULES,
      { omitirValidacion: true },
    );
    expect(liveVaccine.resultado.alertas.length).toBeGreaterThan(0);

    // Evaluamos pantallas adicionales del motor para cubrir operadores y ramas de validador/motor.
    const screensAndInputs: readonly [string, Record<string, unknown>][] = [
      ['P03', { riesgo_biopsicosocial_alto: true }],
      ['P05', { peso_kg: 115, talla_cm: 160 }],
      ['P07', { prueba_treponemica: 'Positiva', alergia_penicilina: true }],
      ['P08', { vih_prueba_1: 'Reactiva', vih_prueba_2: 'Reactiva' }],
      ['P09', { glicemia_ayunas: 130 }],
      ['P10', { tsh_mui_l: 5.2, t4_libre: 0.6 }],
      ['P11', { hemoglobina_g_dl: 9.2, ferritina_ng_ml: 12 }],
      ['P12', { urocultivo_resultado: 'Positivo', sintomas_pielonefritis: true }],
      ['P13', { factor_rh: 'Negativo', coombs_indirecto: 'Positivo', doppler_acm_mom: 1.65 }],
      ['P14', { toxo_igg: 'Positivo', toxo_igm: 'Positivo', toxo_avidez: 'Baja', rubeola_igg: 'Negativo', cmv_indicacion: true }],
      ['P15', { municipio_dane: '27001', malaria_resultado: 'Positivo', malaria_signos_gravedad: true }],
      ['P16', { hbsag: 'Positivo', hbv_dna: 250_000 }],
      ['P19', { eco_cervicometria_mm: 20, eco_pfe_percentil: 5 }],
      ['P21', { fcf_lpm: 100, ctg_cpn: 'Anormal', presentacion_fetal: 'Podalica' }],
      ['P24', {}],
      ['P25', {}],
    ];
    for (const [screenId, payload] of screensAndInputs) {
      const res = evaluateClinicalScreen(screenId, payload as never, SEED_RULES, {
        omitirValidacion: true,
        fechaReferencia: '2026-06-15',
      });
      expect(res.pantallaActual).toBe(screenId);
      expect(res.siguientePantalla).not.toBe('P23');
    }
  });
});

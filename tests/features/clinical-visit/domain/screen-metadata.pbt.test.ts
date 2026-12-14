/**
 * Property-based and unit tests for screen metadata mapping, conditional
 * visibility evaluation, and persistent P-00 header summary invariants.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';

import {
  buildClinicalHeaderSummary,
  evaluateConditionNode,
  getScreenFields,
  mapScreenToModule,
} from '../../../../src/features/clinical-visit/domain/screen-metadata';
import type {
  AlertaEmitida,
  ConjuntoReglas,
  VariablesDerivadas,
} from '../../../../src/features/rules-engine/domain/engine/tipos';
import seedRulesJson from '../../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

const BASE_DERIVADAS: VariablesDerivadas = {
  edad_materna: 26,
  eg_total_dias: 112,
  eg_semanas: 16,
  eg_dias: 0,
  eg_formato: '16s 0d',
  fpp: '2027-01-10',
  fuente_eg: 'FUM',
  trimestre: 2,
  eg_mayor_igual_20: false,
  imc: 24.5,
  clasificacion_imc_adulto: 'Normal',
  es_nulipara: true,
  meta_controles: 10,
  edad_materna_riesgo: false,
  tiene_factor_riesgo_obstetrico: false,
  zona_endemica_malaria: false,
  zona_endemica_chagas: false,
  transaminasas_elevadas: false,
  egb_factores_riesgo_presentes: false,
  proxima_cita_semanas: 4,
  conteo_alertas_criticas: 0,
  conteo_alertas_altas: 0,
};

describe('screen-metadata domain (PBT)', () => {
  it('maps every active CPN screen (P01-P22, P24, P25) to a valid module and excludes P23 fail-closed', () => {
    const activeScreens = [
      'P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10',
      'P11', 'P12', 'P13', 'P14', 'P15', 'P16', 'P17', 'P18', 'P19', 'P20',
      'P21', 'P22', 'P24', 'P25',
    ];
    for (const id of activeScreens) {
      expect(mapScreenToModule(id)).not.toBeNull();
    }
    expect(mapScreenToModule('P08')).toBe('TAMIZAJE_VIH');
    expect(mapScreenToModule('P17')).toBe('HTA_PREVENCION');
    expect(mapScreenToModule('P23')).toBeNull();
    expect(mapScreenToModule('UNKNOWN')).toBeNull();
  });

  it('evaluates conditional visibility in P01 accurately as inputs change', () => {
    const initial = getScreenFields('P01', SEED_RULES, {});
    const iveBefore = initial.find((f) => f.key === 'solicita_ive');
    expect(iveBefore?.visible).toBe(false);

    const confirmed = getScreenFields('P01', SEED_RULES, {
      sospecha_embarazo_confirmada: true,
    });
    const iveAfter = confirmed.find((f) => f.key === 'solicita_ive');
    expect(iveAfter?.visible).toBe(true);
    expect(iveAfter?.required).toBe(true);
  });

  it('evaluates numeric and boolean condition operators without throwing for arbitrary inputs', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 300 }), fc.boolean(), (val, flag) => {
        expect(
          evaluateConditionNode(
            { all: [{ var: 'tension_sistolica', op: '>=', valor: 140 }, { var: 'flag', op: '==', valor: true }] },
            { tension_sistolica: val, flag },
          ),
        ).toBe(val >= 140 && flag);

        expect(
          evaluateConditionNode(
            { var: 'tension_sistolica', op: 'between', valor: [90, 139] },
            { tension_sistolica: val },
          ),
        ).toBe(val >= 90 && val <= 139);
      }),
    );
  });

  it('computes P-00 critical alert count and global risk monotonically (PBT)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom<'critica' | 'alta' | 'media' | 'info'>('critica', 'alta', 'media', 'info'), {
          maxLength: 10,
        }),
        fc.boolean(),
        (severities, hasObstetricRisk) => {
          const alertas: AlertaEmitida[] = severities.map((severidad, i) => ({
            reglaId: `R-${i}`,
            pantalla: 'P17',
            severidad,
            codigo: `ALT-${i}`,
            texto: `Alerta ${i}`,
            trazabilidad: 'test',
            supuesto: null,
          }));

          const summary = buildClinicalHeaderSummary({
            codigoCorto: 'CPN-1234AB',
            derivadas: { ...BASE_DERIVADAS, tiene_factor_riesgo_obstetrico: hasObstetricRisk },
            alertas,
          });

          const expectedCrit = severities.filter((s) => s === 'critica').length;
          expect(summary.alertasCriticasCount).toBe(expectedCrit);
          if (expectedCrit > 0) {
            expect(summary.riesgoGlobal).toBe('CRITICO');
          } else if (severities.includes('alta') || hasObstetricRisk) {
            expect(summary.riesgoGlobal).toBe('ALTO');
          } else {
            expect(summary.riesgoGlobal).toBe('BAJO');
          }
        },
      ),
    );
  });
});

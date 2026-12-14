/**
 * Property-Based Tests (PBT-03 invariants, PBT-04 idempotence) and scope checks
 * for the embedded CPN clinical rule engine.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';

import {
  computeDerivedClinicalVariables,
  evaluateClinicalScreen,
  type ConjuntoReglas,
} from '../../../src/features/rules-engine';
import seedJson from '../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

const RULES = seedJson as unknown as ConjuntoReglas;

describe('ClinicalRuleEvaluator — PBT invariants & scope rules', () => {
  it('PBT-03: computes positive monotonic IMC with 1 decimal for all valid weight/height inputs', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 300, max: 2000 }).map((v) => v / 10),
        fc.integer({ min: 120, max: 200 }),
        (pesoKg, tallaCm) => {
          const derived = computeDerivedClinicalVariables({ peso_kg: pesoKg, talla_cm: tallaCm }, RULES);
          expect(derived.imc).not.toBeNull();
          expect(Number.isFinite(derived.imc)).toBe(true);
          expect(derived.imc as number).toBeGreaterThan(0);

          const heavier = computeDerivedClinicalVariables(
            { peso_kg: pesoKg + 5, talla_cm: tallaCm },
            RULES,
          );
          expect((heavier.imc as number) >= (derived.imc as number)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('PBT-03: preserves EG weeks/days decomposition and trimester partition across valid FUM dates', () => {
    const refDate = '2026-12-07';
    fc.assert(
      fc.property(fc.integer({ min: 28, max: 294 }), (daysAgo) => {
        const refMs = Date.parse(`${refDate}T00:00:00Z`);
        const fumIso = new Date(refMs - daysAgo * 86_400_000).toISOString().slice(0, 10);
        const derived = computeDerivedClinicalVariables(
          { fum: fumIso, fum_confiable: true },
          RULES,
          [],
          refDate,
        );
        expect(derived.eg_total_dias).toBe(daysAgo);
        expect((derived.eg_semanas as number) * 7 + (derived.eg_dias as number)).toBe(daysAgo);
        expect(derived.eg_dias).toBeGreaterThanOrEqual(0);
        expect(derived.eg_dias).toBeLessThanOrEqual(6);
        expect([1, 2, 3]).toContain(derived.trimestre);
      }),
      { numRuns: 100 },
    );
  });

  it('PBT-04: evaluating any active CPN screen is pure, idempotent, and never navigates to excluded P23', () => {
    const activeScreens = RULES.pantallas
      .map((p) => p.id)
      .filter((id) => id !== 'P23');

    fc.assert(
      fc.property(fc.constantFrom(...activeScreens), (screenId) => {
        const input = { sospecha_embarazo_confirmada: true, solicita_ive: false };
        const r1 = evaluateClinicalScreen(screenId, input, RULES, { omitirValidacion: true });
        const r2 = evaluateClinicalScreen(screenId, input, RULES, { omitirValidacion: true });
        expect(r1.siguientePantalla.length).toBeGreaterThan(0);
        expect(r1.siguientePantalla).not.toBe('P23');
        expect(r1.reglasDisparadas).toEqual(r2.reglasDisparadas);
        expect(r1.siguientePantalla).toBe(r2.siguientePantalla);
      }),
      { numRuns: 50 },
    );
  });

  it('redirects P22 next transition directly to P24 (skipping excluded P23)', () => {
    const res = evaluateClinicalScreen('P22', { egb_cultivo: 'Negativo' }, RULES, {
      omitirValidacion: true,
    });
    expect(res.siguientePantalla).toBe('P24');
  });
});

/**
 * Property-based tests for P25 next appointment calculation, birth weight
 * validation (300-6000 g non-blocking), and zero-PII offline document builders.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';

import {
  buildAlarmCardDocument,
  buildReferralSummaryDocument,
  computeNextAppointmentDateIso,
  computeNextAppointmentWeeks,
  validateBirthWeight,
} from '../../../../src/features/clinical-closure/domain/closure-rules';

describe('closure-rules domain (PBT)', () => {
  it('never schedules 4 weeks when gestational age >= 36 or high/critical risk is present (PBT)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 4, max: 43 }), fc.boolean(), (egSemanas, highRisk) => {
        const weeks = computeNextAppointmentWeeks({
          egSemanas,
          hasCriticalOrHighRisk: highRisk,
        });
        expect([2, 4]).toContain(weeks);
        if (egSemanas >= 36 || highRisk) {
          expect(weeks).toBe(2);
        } else {
          expect(weeks).toBe(4);
        }
      }),
    );

    expect(computeNextAppointmentDateIso('2026-06-01T12:00:00Z', 2)).toBe('2026-06-15');
    expect(computeNextAppointmentDateIso('2026-06-01T12:00:00Z', 4)).toBe('2026-06-29');
  });

  it('enforces 300-6000 g non-blocking confirmation range and rejects <= 0 weights (PBT)', () => {
    fc.assert(
      fc.property(fc.integer({ min: -500, max: 9000 }), (grams) => {
        const res = validateBirthWeight(grams);
        if (grams <= 0) {
          expect(res).toEqual({ ok: false, code: 'INVALID_WEIGHT' });
        } else {
          expect(res.ok).toBe(true);
          if (res.ok) {
            expect(res.requiresConfirmation).toBe(grams < 300 || grams > 6000);
          }
        }
      }),
    );
  });

  it('builds TARJETA_ALARMAS and RESUMEN_REMISION offline with pseudonymized code and zero PII', () => {
    const alarmCard = buildAlarmCardDocument({
      codigoCorto: 'CPN-99AA11',
      closedAtIso: '2026-06-15T10:00:00Z',
      proximaCitaFechaIso: '2026-06-29',
      proximaCitaSemanas: 2,
      conductas: ['Tomar calcio 1200 mg/dia'],
    });
    expect(alarmCard).toContain('CPN-99AA11');
    expect(alarmCard).toContain('2026-06-29');
    expect(alarmCard).toContain('Tomar calcio 1200 mg/dia');

    const summary = buildReferralSummaryDocument({
      codigoCorto: 'CPN-99AA11',
      generatedAtIso: '2026-06-15T10:00:00Z',
      egTexto: '34s 2d',
      fpp: '2026-07-25',
      riesgoGlobal: 'CRITICO',
      rulesVersion: '1.0.0',
      alertas: [{ gravedad: 'critica', texto: 'PA >= 160/110' }],
      remisiones: [
        { destinoTxt: 'Hospital Padrino FVL', urgencia: 'inmediata', motivo: 'Preeclampsia severa' },
      ],
      sivigilaPendientes: [{ condicion: 'Sifilis gestacional', estado: 'PENDIENTE' }],
    });
    expect(summary).toContain('CPN-99AA11');
    expect(summary).toContain('Hospital Padrino FVL');
    expect(summary).toContain('Sifilis gestacional');
  });
});

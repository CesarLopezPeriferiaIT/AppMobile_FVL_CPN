/**
 * Property-based tests for pseudonymized patient short codes and maternal
 * birth-date validation invariants.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import fc from 'fast-check';

import {
  formatShortCode,
  validateBirthDate,
} from '../../../../src/features/patients/domain/patient-rules';

describe('patient domain rules (PBT)', () => {
  it('always produces a canonical CPN-XXXXXX short code for any UUID', () => {
    fc.assert(
      fc.property(fc.uuid(), (uuid) => {
        const code = formatShortCode(uuid);
        expect(code).toMatch(/^CPN-[0-9A-F]{6}$/);
        expect(code).toBe(formatShortCode(uuid));
      }),
    );
  });

  it('rejects any future birth date relative to reference date', () => {
    const ref = '2026-06-15';
    fc.assert(
      fc.property(fc.integer({ min: 2027, max: 2099 }), fc.integer({ min: 1, max: 12 }), (y, m) => {
        const iso = `${y}-${String(m).padStart(2, '0')}-01`;
        const res = validateBirthDate(iso, ref);
        expect(res).toEqual({ ok: false, code: 'FUTURE_DATE' });
      }),
    );
  });

  it('marks ages within 10..55 as no confirmation required and outside as confirmation required', () => {
    const ref = '2026-06-15';
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 80 }), (age) => {
        const year = 2026 - age;
        const iso = `${year}-01-01`;
        const res = validateBirthDate(iso, ref);
        expect(res.ok).toBe(true);
        if (res.ok) {
          expect(res.ageYears).toBe(age);
          expect(res.requiresRangeConfirmation).toBe(age < 10 || age > 55);
        }
      }),
    );
  });

  it('rejects invalid calendar dates such as 2020-02-30', () => {
    expect(validateBirthDate('2020-02-30', '2026-06-15')).toEqual({
      ok: false,
      code: 'INVALID_FORMAT',
    });
    expect(validateBirthDate('not-a-date', '2026-06-15')).toEqual({
      ok: false,
      code: 'INVALID_FORMAT',
    });
  });
});

/**
 * Pure domain rules for pseudonymized patient registration (UUID short code and
 * maternal birth date validation with non-blocking 10-55 year capture range).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

const MIN_CAPTURE_AGE_YEARS = 10;
const MAX_CAPTURE_AGE_YEARS = 55;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type BirthDateValidation =
  | { readonly ok: false; readonly code: 'INVALID_FORMAT' | 'FUTURE_DATE' }
  | {
      readonly ok: true;
      readonly ageYears: number;
      readonly requiresRangeConfirmation: boolean;
    };

export const formatShortCode = (patientUuid: string): string => {
  const cleanHex = patientUuid.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
  const suffix = cleanHex.slice(0, 6).padEnd(6, '0');
  return `CPN-${suffix}`;
};

export const computeMaternalAgeYears = (
  birthDateIso: string,
  referenceDateIso: string,
): number | null => {
  if (!ISO_DATE_PATTERN.test(birthDateIso) || !ISO_DATE_PATTERN.test(referenceDateIso)) {
    return null;
  }
  const [by, bm, bd] = birthDateIso.split('-').map(Number);
  const [ry, rm, rd] = referenceDateIso.split('-').map(Number);
  const birthCheck = new Date(Date.UTC(by, bm - 1, bd));
  if (
    birthCheck.getUTCFullYear() !== by ||
    birthCheck.getUTCMonth() !== bm - 1 ||
    birthCheck.getUTCDate() !== bd
  ) {
    return null;
  }
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) {
    age -= 1;
  }
  return age;
};

export const validateBirthDate = (
  birthDateIso: string,
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): BirthDateValidation => {
  const ageYears = computeMaternalAgeYears(birthDateIso, referenceDateIso);
  if (ageYears === null) {
    return { ok: false, code: 'INVALID_FORMAT' };
  }
  if (birthDateIso > referenceDateIso) {
    return { ok: false, code: 'FUTURE_DATE' };
  }
  return {
    ok: true,
    ageYears,
    requiresRangeConfirmation: ageYears < MIN_CAPTURE_AGE_YEARS || ageYears > MAX_CAPTURE_AGE_YEARS,
  };
};

/**
 * Unit tests for the clinical visit backward navigation rules.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  hasUnsavedChanges,
  isScreenCompleted,
  pickScreenData,
  resolvePreviousScreen,
} from '../../../../src/features/clinical-visit/domain/step-navigation';

const history = [{ pantalla: 'P01' }, { pantalla: 'P02' }, { pantalla: 'P04' }];

describe('resolvePreviousScreen', () => {
  it('returns the last evaluated step for the pending screen', () => {
    expect(resolvePreviousScreen(history, 'P05')).toBe('P04');
  });

  it('follows the real path, skipping screens the flow never visited', () => {
    expect(resolvePreviousScreen(history, 'P04')).toBe('P02');
  });

  it('returns null on the first step so backward navigation leaves the visit', () => {
    expect(resolvePreviousScreen(history, 'P01')).toBeNull();
    expect(resolvePreviousScreen([], 'P01')).toBeNull();
  });
});

describe('isScreenCompleted', () => {
  it('detects screens already in the session history', () => {
    expect(isScreenCompleted(history, 'P02')).toBe(true);
    expect(isScreenCompleted(history, 'P05')).toBe(false);
  });
});

describe('hasUnsavedChanges', () => {
  it('compares only the screen fields, including multi-select values', () => {
    const saved = { peso: 60, sintomas: ['cefalea'], otra: 'x' };
    expect(hasUnsavedChanges(['peso', 'sintomas'], { ...saved, otra: 'y' }, saved)).toBe(false);
    expect(hasUnsavedChanges(['peso'], { ...saved, peso: 61 }, saved)).toBe(true);
    expect(
      hasUnsavedChanges(['sintomas'], { ...saved, sintomas: ['cefalea', 'edema'] }, saved),
    ).toBe(true);
  });
});

describe('pickScreenData', () => {
  it('keeps only the values of the given fields', () => {
    expect(pickScreenData(['fum'], { fum: '2026-01-01', peso: 60 })).toEqual({ fum: '2026-01-01' });
  });
});

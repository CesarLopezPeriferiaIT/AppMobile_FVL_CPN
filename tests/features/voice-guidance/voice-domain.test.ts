/**
 * Pure rules of voice guidance: organization flag, user preferences and phrases.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  isFormVoiceEnabled,
  parseVoiceGuidanceConfig,
} from '../../../src/features/voice-guidance/domain/voice-config';
import {
  checkboxPhrase,
  fieldErrorPhrase,
  fieldFocusPhrase,
  formIntroPhrase,
  selectionPhrase,
  stepPhrase,
  submitResultPhrase,
} from '../../../src/features/voice-guidance/domain/voice-phrases';
import {
  DEFAULT_VOICE_PREFERENCES,
  parseVoicePreferences,
  serializeVoicePreferences,
} from '../../../src/features/voice-guidance/domain/voice-preferences';

describe('organization flag', () => {
  it('is off unless explicitly enabled', () => {
    expect(parseVoiceGuidanceConfig({}).enabled).toBe(false);
    expect(parseVoiceGuidanceConfig({ EXPO_PUBLIC_TTS_ENABLED: 'yes' }).enabled).toBe(false);
    expect(parseVoiceGuidanceConfig({ EXPO_PUBLIC_TTS_ENABLED: ' TRUE ' }).enabled).toBe(true);
  });

  it('limits the voice to the listed forms, or all of them when the list is empty', () => {
    const all = parseVoiceGuidanceConfig({ EXPO_PUBLIC_TTS_ENABLED: 'true' });
    const some = parseVoiceGuidanceConfig({
      EXPO_PUBLIC_TTS_ENABLED: 'true',
      EXPO_PUBLIC_TTS_FORMS: 'patient-register, clinical-visit',
    });
    expect(isFormVoiceEnabled(all, 'outcome')).toBe(true);
    expect(isFormVoiceEnabled(some, 'clinical-visit')).toBe(true);
    expect(isFormVoiceEnabled(some, 'outcome')).toBe(false);
    expect(isFormVoiceEnabled(parseVoiceGuidanceConfig({}), 'outcome')).toBe(false);
  });
});

describe('user preferences', () => {
  it('defaults to off and survives a round trip', () => {
    expect(parseVoicePreferences(null)).toEqual(DEFAULT_VOICE_PREFERENCES);
    expect(DEFAULT_VOICE_PREFERENCES.enabled).toBe(false);
    const custom = { enabled: true, rate: 1.5, volume: 0.7, voiceId: 'es-co-1' };
    expect(parseVoicePreferences(serializeVoicePreferences(custom))).toEqual(custom);
  });

  it('clamps out-of-range values and ignores corrupt data', () => {
    expect(parseVoicePreferences('{"enabled":true,"rate":9,"volume":-1}')).toEqual({
      enabled: true,
      rate: 2,
      volume: 0,
      voiceId: null,
    });
    expect(parseVoicePreferences('not json')).toEqual(DEFAULT_VOICE_PREFERENCES);
  });
});

describe('phrases', () => {
  it('reads label, required mark, hint and format on focus', () => {
    expect(
      fieldFocusPhrase({
        label: 'Fecha de nacimiento',
        required: true,
        hint: 'Según el documento',
        format: 'AAAA-MM-DD',
      }),
    ).toBe('Fecha de nacimiento. obligatorio. Según el documento. Formato: AAAA-MM-DD.');
  });

  it('never reads the option of a sensitive field', () => {
    expect(selectionPhrase({ label: 'Estado materno', option: 'Viva', sensitive: false })).toBe(
      'Estado materno. Viva seleccionado.',
    );
    const sensitive = selectionPhrase({
      label: 'VIH Prueba 1',
      option: 'Reactiva',
      sensitive: true,
    });
    expect(sensitive).toBe('VIH Prueba 1. opción seleccionada.');
    expect(sensitive).not.toContain('Reactiva');
  });

  it('builds intro, step, checkbox, error and result phrases', () => {
    expect(
      formIntroPhrase({ title: 'Registrar gestante', instruction: 'Complete los datos' }),
    ).toBe('Registrar gestante. Complete los datos.');
    expect(stepPhrase({ number: 3, name: 'Signos vitales' })).toBe('Paso 3: Signos vitales.');
    expect(stepPhrase({ number: 2, total: 4, name: 'Datos' })).toBe('Paso 2 de 4: Datos.');
    expect(checkboxPhrase({ label: 'Acepto', checked: true })).toBe('Acepto. marcado.');
    expect(fieldErrorPhrase({ label: 'Peso', message: 'Ingrese un número.' })).toBe(
      'Error en Peso. Ingrese un número.',
    );
    expect(submitResultPhrase({ errorCount: 3, firstError: 'Peso: requerido' })).toBe(
      'Hay 3 campos por corregir. Peso: requerido.',
    );
    expect(submitResultPhrase({ errorCount: 1 })).toBe('Hay 1 campo por corregir.');
    expect(submitResultPhrase({ errorCount: 0, successMessage: 'Gestante guardada' })).toBe(
      'Gestante guardada.',
    );
  });
});

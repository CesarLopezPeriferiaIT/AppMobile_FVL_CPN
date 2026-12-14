/**
 * Organization-level switch for voice guidance (level 1 configuration).
 * Values come from build-time variables: EXPO_PUBLIC_TTS_ENABLED and EXPO_PUBLIC_TTS_FORMS.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export type VoiceGuidanceConfig = {
  /** false: the voice module is not initialized and no control is shown. */
  readonly enabled: boolean;
  /** Form ids with voice guidance, or 'all' when the variable is empty. */
  readonly forms: readonly string[] | 'all';
};

export type RawVoiceGuidanceConfig = {
  readonly EXPO_PUBLIC_TTS_ENABLED?: string;
  readonly EXPO_PUBLIC_TTS_FORMS?: string;
};

/** Off unless explicitly enabled: an unset variable never turns the voice on. */
export const parseVoiceGuidanceConfig = (raw: RawVoiceGuidanceConfig): VoiceGuidanceConfig => {
  const enabled = raw.EXPO_PUBLIC_TTS_ENABLED?.trim().toLowerCase() === 'true';
  const forms = (raw.EXPO_PUBLIC_TTS_FORMS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return { enabled, forms: forms.length > 0 ? forms : 'all' };
};

export const isFormVoiceEnabled = (config: VoiceGuidanceConfig, formId: string): boolean =>
  config.enabled && (config.forms === 'all' || config.forms.includes(formId));

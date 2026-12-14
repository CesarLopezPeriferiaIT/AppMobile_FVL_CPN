/**
 * User preferences for voice guidance (level 2 configuration): on/off, rate,
 * volume and voice. Off by default.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export type VoicePreferences = {
  readonly enabled: boolean;
  readonly rate: number;
  readonly volume: number;
  /** Voice identifier returned by the device, or null for the default Spanish voice. */
  readonly voiceId: string | null;
};

export const RATE_OPTIONS = [0.5, 0.75, 1, 1.5, 2] as const;
export const VOLUME_OPTIONS = [0.4, 0.7, 1] as const;

export const DEFAULT_VOICE_PREFERENCES: VoicePreferences = {
  enabled: false,
  rate: 1,
  volume: 1,
  voiceId: null,
};

const clamp = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

/** Tolerant parser: a corrupt or old stored value falls back to the defaults. */
export const parseVoicePreferences = (stored: string | null): VoicePreferences => {
  if (!stored) {
    return DEFAULT_VOICE_PREFERENCES;
  }
  try {
    const data = JSON.parse(stored) as Record<string, unknown>;
    return {
      enabled: data.enabled === true,
      rate: clamp(data.rate, 0.5, 2, DEFAULT_VOICE_PREFERENCES.rate),
      volume: clamp(data.volume, 0, 1, DEFAULT_VOICE_PREFERENCES.volume),
      voiceId: typeof data.voiceId === 'string' && data.voiceId ? data.voiceId : null,
    };
  } catch {
    return DEFAULT_VOICE_PREFERENCES;
  }
};

export const serializeVoicePreferences = (preferences: VoicePreferences): string =>
  JSON.stringify(preferences);

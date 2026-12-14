/**
 * Reads the organization flag and stores the user preference on the device.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { secureStorage, type SecureStorage } from '../../../core/storage/secure-storage';
import { parseVoiceGuidanceConfig, type VoiceGuidanceConfig } from '../domain/voice-config';
import {
  parseVoicePreferences,
  serializeVoicePreferences,
  type VoicePreferences,
} from '../domain/voice-preferences';

// Expo solo sustituye process.env.EXPO_PUBLIC_* cuando se accede por nombre.
export const readVoiceGuidanceConfig = (): VoiceGuidanceConfig =>
  parseVoiceGuidanceConfig({
    EXPO_PUBLIC_TTS_ENABLED: process.env.EXPO_PUBLIC_TTS_ENABLED,
    EXPO_PUBLIC_TTS_FORMS: process.env.EXPO_PUBLIC_TTS_FORMS,
  });

export const VOICE_PREFERENCES_KEY = 'voice-guidance.preferences';

export type VoicePreferencesRepository = {
  readonly load: () => Promise<VoicePreferences>;
  readonly save: (preferences: VoicePreferences) => Promise<void>;
};

export const createVoicePreferencesRepository = (
  storage: SecureStorage = secureStorage,
): VoicePreferencesRepository => ({
  load: async () => {
    try {
      return parseVoicePreferences(await storage.getItem(VOICE_PREFERENCES_KEY));
    } catch {
      return parseVoicePreferences(null);
    }
  },
  save: async (preferences) => {
    try {
      await storage.setItem(VOICE_PREFERENCES_KEY, serializeVoicePreferences(preferences));
    } catch {
      // Si el almacenamiento falla, la preferencia vale solo para esta sesión.
    }
  },
});

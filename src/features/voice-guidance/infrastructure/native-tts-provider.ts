/**
 * Native provider backed by expo-speech (Android TextToSpeech / iOS AVSpeechSynthesizer).
 * The module is imported lazily, so with the organization flag off nothing is loaded.
 * A binary built before expo-speech was added has no native module: the provider then
 * reports itself as unsupported and the voice control stays hidden.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { TTSProvider, TTSVoice } from '../application/tts-service';

type SpeechModule = typeof import('expo-speech');

export const createNativeTTSProvider = (
  load: () => Promise<SpeechModule> = () => import('expo-speech'),
): TTSProvider => {
  let speech: SpeechModule | null = null;
  let supported: boolean | null = null;

  const ensure = async (): Promise<SpeechModule | null> => {
    if (supported === false) {
      return null;
    }
    if (speech) {
      return speech;
    }
    try {
      const module = await load();
      // Falla aquí si el binario instalado no trae el módulo nativo.
      await module.getAvailableVoicesAsync();
      speech = module;
      supported = true;
      return module;
    } catch {
      supported = false;
      return null;
    }
  };

  return {
    id: 'native',
    isSupported: async () => (await ensure()) !== null,
    speak: (text, options) => {
      if (!speech) {
        return;
      }
      speech.speak(text, {
        language: options.language,
        rate: options.rate,
        volume: options.volume,
        voice: options.voiceId ?? undefined,
      });
    },
    cancel: () => {
      void speech?.stop();
    },
    getVoices: async (): Promise<readonly TTSVoice[]> => {
      const module = await ensure();
      if (!module) {
        return [];
      }
      const voices = await module.getAvailableVoicesAsync();
      return voices.map((voice) => ({
        id: voice.identifier,
        name: voice.name,
        language: voice.language,
      }));
    },
  };
};

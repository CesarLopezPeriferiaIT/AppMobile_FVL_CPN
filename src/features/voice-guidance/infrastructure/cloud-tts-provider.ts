/**
 * Placeholder for a premium cloud voice (Azure AI Speech, Amazon Polly, Google TTS).
 * [POR CONFIRMAR] It must go through the backend, which keeps the credentials: no key
 * may live in the app. Until that endpoint exists the provider reports itself as
 * unsupported, so the service keeps using the native voice.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { TTSProvider } from '../application/tts-service';

export const createCloudTTSProvider = (): TTSProvider => ({
  id: 'cloud',
  isSupported: async () => false,
  speak: () => undefined,
  cancel: () => undefined,
  getVoices: async () => [],
});

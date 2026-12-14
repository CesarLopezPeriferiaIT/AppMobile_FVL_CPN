/**
 * TTSService: cancels before every utterance, debounces focus announcements,
 * respects the user switch and the screen reader, and swaps providers.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  createTTSService,
  rankSpanishVoices,
  type TTSProvider,
  type TTSSettings,
} from '../../../src/features/voice-guidance/application/tts-service';
import { createCloudTTSProvider } from '../../../src/features/voice-guidance/infrastructure/cloud-tts-provider';
import { createNativeTTSProvider } from '../../../src/features/voice-guidance/infrastructure/native-tts-provider';

const fakeProvider = (): TTSProvider & { spoken: string[]; cancels: number } => {
  const state = { spoken: [] as string[], cancels: 0 };
  return Object.assign(state, {
    id: 'native' as const,
    isSupported: async () => true,
    speak: (text: string) => {
      state.spoken.push(text);
    },
    cancel: () => {
      state.cancels += 1;
    },
    getVoices: async () => [],
  });
};

const ON: TTSSettings = {
  enabled: true,
  rate: 1,
  volume: 1,
  voiceId: null,
  screenReaderActive: false,
};

describe('createTTSService', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('cancels the current utterance before speaking a new one', () => {
    const provider = fakeProvider();
    const service = createTTSService({ provider, getSettings: () => ON });
    service.speak('Uno');
    service.speak('Dos');
    expect(provider.spoken).toEqual(['Uno', 'Dos']);
    expect(provider.cancels).toBe(2);
  });

  it('keeps only the last focus announcement inside the 300 ms window', () => {
    const provider = fakeProvider();
    const service = createTTSService({ provider, getSettings: () => ON });
    service.speakDebounced('Campo 1');
    jest.advanceTimersByTime(100);
    service.speakDebounced('Campo 2');
    jest.advanceTimersByTime(100);
    service.speakDebounced('Campo 3');
    jest.advanceTimersByTime(299);
    expect(provider.spoken).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(provider.spoken).toEqual(['Campo 3']);
  });

  it('cancel() drops the pending announcement and stops the voice', () => {
    const provider = fakeProvider();
    const service = createTTSService({ provider, getSettings: () => ON });
    service.speakDebounced('Pendiente');
    service.cancel();
    jest.runAllTimers();
    expect(provider.spoken).toEqual([]);
    expect(provider.cancels).toBe(1);
  });

  it('stays silent when the user switch is off, except for the voice test', () => {
    const provider = fakeProvider();
    const service = createTTSService({ provider, getSettings: () => ({ ...ON, enabled: false }) });
    service.speak('No');
    service.speak('Probar voz', { force: true });
    expect(provider.spoken).toEqual(['Probar voz']);
  });

  it('never speaks over TalkBack or VoiceOver', () => {
    const provider = fakeProvider();
    const service = createTTSService({
      provider,
      getSettings: () => ({ ...ON, screenReaderActive: true }),
    });
    service.speak('Duplicado');
    service.speak('Duplicado', { force: true });
    expect(provider.spoken).toEqual([]);
  });

  it('passes the preferences and Colombian Spanish to the provider', () => {
    const speak = jest.fn();
    const service = createTTSService({
      provider: { ...fakeProvider(), speak },
      getSettings: () => ({ ...ON, rate: 1.5, volume: 0.7, voiceId: 'v1' }),
    });
    service.speak('Hola');
    expect(speak).toHaveBeenCalledWith('Hola', {
      rate: 1.5,
      volume: 0.7,
      voiceId: 'v1',
      language: 'es-CO',
    });
  });

  it('works with any provider (the cloud placeholder is unsupported)', async () => {
    const service = createTTSService({ provider: createCloudTTSProvider(), getSettings: () => ON });
    expect(service.providerId).toBe('cloud');
    await expect(service.isSupported()).resolves.toBe(false);
  });
});

describe('native provider', () => {
  it('reports itself unsupported when the binary has no speech module', async () => {
    const provider = createNativeTTSProvider(async () => {
      throw new Error("Cannot find native module 'ExpoSpeech'");
    });
    await expect(provider.isSupported()).resolves.toBe(false);
    await expect(provider.getVoices()).resolves.toEqual([]);
    expect(() =>
      provider.speak('x', { rate: 1, volume: 1, voiceId: null, language: 'es-CO' }),
    ).not.toThrow();
  });
});

describe('rankSpanishVoices', () => {
  it('keeps Spanish voices, Colombia first', () => {
    const ranked = rankSpanishVoices([
      { id: 'en', name: 'Samantha', language: 'en-US' },
      { id: 'es', name: 'Monica', language: 'es-ES' },
      { id: 'mx', name: 'Paulina', language: 'es-MX' },
      { id: 'co', name: 'Ximena', language: 'es_CO' },
    ]);
    expect(ranked.map((v) => v.id)).toEqual(['co', 'mx', 'es']);
  });
});

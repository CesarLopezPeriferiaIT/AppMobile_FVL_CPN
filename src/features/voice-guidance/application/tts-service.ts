/**
 * Text-to-speech service with interchangeable providers (native, cloud).
 * Rules: every new utterance cancels the previous one (no queue builds up when
 * moving fast between fields), focus announcements are debounced, and nothing
 * is spoken while the voice is off or a screen reader is active.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export type TTSVoice = {
  readonly id: string;
  readonly name: string;
  readonly language: string;
};

export type TTSSpeakOptions = {
  readonly rate: number;
  readonly volume: number;
  readonly voiceId: string | null;
  readonly language: string;
};

export type TTSProvider = {
  readonly id: 'native' | 'cloud';
  readonly isSupported: () => Promise<boolean>;
  readonly speak: (text: string, options: TTSSpeakOptions) => void;
  readonly cancel: () => void;
  readonly getVoices: () => Promise<readonly TTSVoice[]>;
};

export type TTSSettings = {
  readonly enabled: boolean;
  readonly rate: number;
  readonly volume: number;
  readonly voiceId: string | null;
  /** TalkBack or VoiceOver already reads the screen: speaking would duplicate it. */
  readonly screenReaderActive: boolean;
};

export type Scheduler = {
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
};

export type TTSService = {
  /** Speaks now, cancelling what was being read. `force` ignores the user switch (voice test). */
  readonly speak: (text: string, options?: { readonly force?: boolean }) => void;
  /** Speaks after the debounce window; a newer request inside the window replaces it. */
  readonly speakDebounced: (text: string) => void;
  readonly cancel: () => void;
  readonly isSupported: () => Promise<boolean>;
  readonly getVoices: () => Promise<readonly TTSVoice[]>;
  readonly providerId: TTSProvider['id'];
};

export const DEFAULT_LANGUAGE = 'es-CO';
export const FOCUS_DEBOUNCE_MS = 300;

const defaultScheduler: Scheduler = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export const createTTSService = (deps: {
  readonly provider: TTSProvider;
  readonly getSettings: () => TTSSettings;
  readonly language?: string;
  readonly debounceMs?: number;
  readonly scheduler?: Scheduler;
}): TTSService => {
  const scheduler = deps.scheduler ?? defaultScheduler;
  const debounceMs = deps.debounceMs ?? FOCUS_DEBOUNCE_MS;
  let pending: unknown = null;

  const clearPending = (): void => {
    if (pending !== null) {
      scheduler.clearTimeout(pending);
      pending = null;
    }
  };

  const speakNow = (text: string, force: boolean): void => {
    const settings = deps.getSettings();
    const trimmed = text.trim();
    if (!trimmed || settings.screenReaderActive || (!settings.enabled && !force)) {
      return;
    }
    deps.provider.cancel();
    deps.provider.speak(trimmed, {
      rate: settings.rate,
      volume: settings.volume,
      voiceId: settings.voiceId,
      language: deps.language ?? DEFAULT_LANGUAGE,
    });
  };

  return {
    providerId: deps.provider.id,
    speak: (text, options) => {
      clearPending();
      speakNow(text, options?.force === true);
    },
    speakDebounced: (text) => {
      clearPending();
      pending = scheduler.setTimeout(() => {
        pending = null;
        speakNow(text, false);
      }, debounceMs);
    },
    cancel: () => {
      clearPending();
      deps.provider.cancel();
    },
    isSupported: () => deps.provider.isSupported(),
    getVoices: () => deps.provider.getVoices(),
  };
};

/** Picks the Spanish voices, preferring Colombia, then Latin America, then any Spanish. */
export const rankSpanishVoices = (voices: readonly TTSVoice[]): readonly TTSVoice[] => {
  const score = (language: string): number => {
    const code = language.replace('_', '-').toLowerCase();
    if (code === 'es-co') return 0;
    if (code === 'es-419' || code === 'es-us' || code === 'es-mx') return 1;
    if (code.startsWith('es')) return 2;
    return 99;
  };
  return voices
    .filter((voice) => score(voice.language) < 99)
    .slice()
    .sort((a, b) => score(a.language) - score(b.language) || a.name.localeCompare(b.name));
};

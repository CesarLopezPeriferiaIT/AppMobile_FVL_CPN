/**
 * Root provider for voice guidance. With the organization flag off it renders its
 * children and does nothing else. Otherwise it loads the stored preference, checks
 * the speech engine, follows TalkBack/VoiceOver and stops speaking when the app
 * goes to the background.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, AppState } from 'react-native';

import { createTTSService, rankSpanishVoices, type TTSService } from '../application/tts-service';
import { isFormVoiceEnabled, type VoiceGuidanceConfig } from '../domain/voice-config';
import type { VoicePreferences } from '../domain/voice-preferences';
import { createNativeTTSProvider } from '../infrastructure/native-tts-provider';
import {
  createVoicePreferencesRepository,
  readVoiceGuidanceConfig,
  type VoicePreferencesRepository,
} from '../infrastructure/voice-guidance-settings';
import { useVoiceGuidanceStore } from './voice-guidance-store';

type VoiceGuidanceContextValue = {
  readonly config: VoiceGuidanceConfig;
  readonly service: TTSService | null;
  readonly repository: VoicePreferencesRepository;
};

const DISABLED_CONTEXT: VoiceGuidanceContextValue = {
  config: { enabled: false, forms: [] },
  service: null,
  repository: {
    load: async () => useVoiceGuidanceStore.getState().preferences,
    save: async () => undefined,
  },
};

const VoiceGuidanceContext = createContext<VoiceGuidanceContextValue>(DISABLED_CONTEXT);

export type VoiceGuidanceProviderProps = {
  readonly children: ReactNode;
  /** Injected in tests; defaults to the build-time flag. */
  readonly config?: VoiceGuidanceConfig;
  /** Injected in tests; defaults to the native provider. */
  readonly createService?: () => TTSService;
  readonly repository?: VoicePreferencesRepository;
};

const createDefaultService = (): TTSService =>
  createTTSService({
    provider: createNativeTTSProvider(),
    getSettings: () => {
      const { preferences, screenReaderActive } = useVoiceGuidanceStore.getState();
      return { ...preferences, screenReaderActive };
    },
  });

export const VoiceGuidanceProvider = ({
  children,
  config: injectedConfig,
  createService = createDefaultService,
  repository: injectedRepository,
}: VoiceGuidanceProviderProps): ReactElement => {
  const [config] = useState(() => injectedConfig ?? readVoiceGuidanceConfig());
  const [service] = useState(() => (config.enabled ? createService() : null));
  const [repository] = useState(() => injectedRepository ?? createVoicePreferencesRepository());

  useEffect(() => {
    const store = useVoiceGuidanceStore.getState();
    if (!service) {
      store.setStatus('disabled');
      return;
    }
    let active = true;
    store.setStatus('loading');
    void (async () => {
      const [preferences, supported, screenReader] = await Promise.all([
        repository.load(),
        service.isSupported(),
        AccessibilityInfo.isScreenReaderEnabled().catch(() => false),
      ]);
      if (!active) {
        return;
      }
      store.setPreferences(preferences);
      store.setScreenReaderActive(screenReader);
      if (!supported) {
        // Registro informativo sin errores visibles: el control simplemente no aparece.
        store.setStatus('unsupported');
        return;
      }
      store.setVoices(rankSpanishVoices(await service.getVoices()));
      if (active) {
        store.setStatus('ready');
      }
    })();

    const screenReaderSub = AccessibilityInfo.addEventListener('screenReaderChanged', (enabled) => {
      useVoiceGuidanceStore.getState().setScreenReaderActive(enabled);
      if (enabled) {
        service.cancel();
      }
    });
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        service.cancel();
      }
    });
    return () => {
      active = false;
      screenReaderSub.remove();
      appStateSub.remove();
      service.cancel();
    };
  }, [service, repository]);

  const value = useMemo(() => ({ config, service, repository }), [config, service, repository]);
  return <VoiceGuidanceContext.Provider value={value}>{children}</VoiceGuidanceContext.Provider>;
};

export type VoiceGuidance = {
  /** True when the control must be shown (flag on and the device can speak). */
  readonly available: boolean;
  readonly enabled: boolean;
  readonly preferences: VoicePreferences;
  readonly screenReaderActive: boolean;
  readonly voices: ReturnType<typeof useVoiceGuidanceStore.getState>['voices'];
  readonly isFormEnabled: (formId: string) => boolean;
  readonly setEnabled: (enabled: boolean) => void;
  readonly updatePreferences: (changes: Partial<VoicePreferences>) => void;
  readonly speak: (text: string) => void;
  readonly speakDebounced: (text: string) => void;
  readonly testVoice: (text: string) => void;
  readonly cancel: () => void;
};

export const useVoiceGuidance = (): VoiceGuidance => {
  const { config, service, repository } = useContext(VoiceGuidanceContext);
  const status = useVoiceGuidanceStore((state) => state.status);
  const preferences = useVoiceGuidanceStore((state) => state.preferences);
  const screenReaderActive = useVoiceGuidanceStore((state) => state.screenReaderActive);
  const voices = useVoiceGuidanceStore((state) => state.voices);

  const updatePreferences = useCallback(
    (changes: Partial<VoicePreferences>) => {
      const next = { ...useVoiceGuidanceStore.getState().preferences, ...changes };
      useVoiceGuidanceStore.getState().setPreferences(next);
      if (changes.enabled === false) {
        service?.cancel();
      }
      void repository.save(next);
    },
    [service, repository],
  );

  const available = service !== null && status === 'ready';
  return {
    available,
    enabled: available && preferences.enabled,
    preferences,
    screenReaderActive,
    voices,
    isFormEnabled: useCallback((formId: string) => isFormVoiceEnabled(config, formId), [config]),
    setEnabled: useCallback(
      (enabled: boolean) => updatePreferences({ enabled }),
      [updatePreferences],
    ),
    updatePreferences,
    speak: useCallback((text: string) => service?.speak(text), [service]),
    speakDebounced: useCallback((text: string) => service?.speakDebounced(text), [service]),
    testVoice: useCallback((text: string) => service?.speak(text, { force: true }), [service]),
    cancel: useCallback(() => service?.cancel(), [service]),
  };
};

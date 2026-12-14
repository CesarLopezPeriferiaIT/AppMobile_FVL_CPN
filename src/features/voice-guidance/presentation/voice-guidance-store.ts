/**
 * Global voice guidance state: availability, user preferences and screen reader status.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { create } from 'zustand';

import type { TTSVoice } from '../application/tts-service';
import { DEFAULT_VOICE_PREFERENCES, type VoicePreferences } from '../domain/voice-preferences';

/**
 * - disabled: the organization flag is off (nothing is loaded).
 * - loading: reading preferences and checking the device.
 * - unsupported: the device or binary has no speech engine (control hidden).
 * - ready: the control is shown.
 */
export type VoiceGuidanceStatus = 'disabled' | 'loading' | 'unsupported' | 'ready';

type VoiceGuidanceState = {
  readonly status: VoiceGuidanceStatus;
  readonly preferences: VoicePreferences;
  readonly screenReaderActive: boolean;
  readonly voices: readonly TTSVoice[];
  readonly setStatus: (status: VoiceGuidanceStatus) => void;
  readonly setPreferences: (preferences: VoicePreferences) => void;
  readonly setScreenReaderActive: (active: boolean) => void;
  readonly setVoices: (voices: readonly TTSVoice[]) => void;
};

export const useVoiceGuidanceStore = create<VoiceGuidanceState>()((set) => ({
  status: 'disabled',
  preferences: DEFAULT_VOICE_PREFERENCES,
  screenReaderActive: false,
  voices: [],
  setStatus: (status) => set({ status }),
  setPreferences: (preferences) => set({ preferences }),
  setScreenReaderActive: (screenReaderActive) => set({ screenReaderActive }),
  setVoices: (voices) => set({ voices }),
}));

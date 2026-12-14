/**
 * Public exports of the voice guidance feature (text-to-speech for forms).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export {
  createTTSService,
  type TTSProvider,
  type TTSService,
  type TTSVoice,
} from './application/tts-service';
export {
  fieldErrorPhrase,
  formIntroPhrase,
  stepPhrase,
  submitResultPhrase,
} from './domain/voice-phrases';
export {
  useVoiceGuidance,
  VoiceGuidanceProvider,
  type VoiceGuidance,
} from './presentation/voice-guidance-provider';
export { VoiceGuidanceControl } from './presentation/voice-guidance-control';
export {
  VoiceGuidanceDock,
  VoiceGuidanceScrollView,
  type VoiceGuidanceDockProps,
} from './presentation/voice-guidance-dock';
export {
  useFormVoice,
  VoiceGuidedForm,
  type FormVoice,
  type VoiceGuidedFormProps,
} from './presentation/voice-guided-form';

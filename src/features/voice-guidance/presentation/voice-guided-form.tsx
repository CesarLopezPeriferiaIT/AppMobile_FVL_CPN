/**
 * Declarative integration: wrapping a form in <VoiceGuidedForm> makes every DS
 * field inside it speak (focus, selection, errors) and reads the form intro.
 * Forms keep their logic untouched; the texts come from the fields themselves.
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
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';

import {
  FieldAnnouncerProvider,
  SensitiveFields,
  type FieldAnnouncement,
  type FieldAnnouncer,
} from '../../../design-system';
import {
  checkboxPhrase,
  fieldErrorPhrase,
  fieldFocusPhrase,
  formIntroPhrase,
  selectionPhrase,
  stepPhrase,
  submitResultPhrase,
} from '../domain/voice-phrases';
import { VoiceGuidanceControl } from './voice-guidance-control';
import { useVoiceGuidanceDock } from './voice-guidance-dock';
import { useVoiceGuidance } from './voice-guidance-provider';

export const announcementPhrase = (announcement: FieldAnnouncement): string => {
  switch (announcement.kind) {
    case 'focus':
      return fieldFocusPhrase(announcement);
    case 'select':
      return selectionPhrase({
        label: announcement.label,
        option: announcement.option ?? '',
        sensitive: announcement.option === null,
      });
    case 'toggle':
      return checkboxPhrase(announcement);
    case 'error':
      return fieldErrorPhrase(announcement);
  }
};

export type FormVoice = {
  readonly announceStep: (step: {
    readonly number: number;
    readonly name: string;
    readonly total?: number;
  }) => void;
  readonly announceResult: (result: {
    readonly errorCount: number;
    readonly firstError?: string | null;
    readonly successMessage?: string;
  }) => void;
};

const NOOP_FORM_VOICE: FormVoice = {
  announceStep: () => undefined,
  announceResult: () => undefined,
};
const FormVoiceContext = createContext<FormVoice>(NOOP_FORM_VOICE);

/** Step and submit announcements for the surrounding guided form (no-op outside one). */
export const useFormVoice = (): FormVoice => useContext(FormVoiceContext);

export type VoiceGuidedFormProps = {
  /** Id used by EXPO_PUBLIC_TTS_FORMS (see TTS.md). */
  readonly formId: string;
  readonly title: string;
  readonly instruction?: string;
  readonly steps?: number;
  /** Every field is sensitive: selected options are never spoken (clinical data). */
  readonly sensitive?: boolean;
  /**
   * Wizard step. The intro becomes "Paso 3: Signos vitales" (the title is the step
   * name unless `name` is given) followed by the instruction.
   */
  readonly step?: { readonly number: number; readonly name?: string; readonly total?: number };
  /**
   * Errors of the last submit. When a new non-empty list arrives the summary is read:
   * "Hay 3 campos por corregir" plus the first message.
   */
  readonly submitErrors?: readonly string[] | null;
  /** Status or error message already shown on screen; read each time it changes. */
  readonly liveMessage?: string | null;
  /** false on compact screens (PIN pad): the preference still applies. */
  readonly showControl?: boolean;
  readonly children: ReactNode;
};

export const VoiceGuidedForm = ({
  formId,
  title,
  instruction,
  steps,
  sensitive = false,
  step,
  submitErrors,
  liveMessage,
  showControl = true,
  children,
}: VoiceGuidedFormProps): ReactElement => {
  const voice = useVoiceGuidance();
  const active = voice.available && voice.isFormEnabled(formId);
  const { speak, speakDebounced, enabled } = voice;
  const docked = useVoiceGuidanceDock(active && showControl);
  const intro = step
    ? formIntroPhrase({
        title: stepPhrase({ number: step.number, total: step.total, name: step.name ?? title }),
        instruction,
      })
    : formIntroPhrase({ title, instruction, steps });

  // Lee el título al entrar con la voz activa, y al activarla desde este formulario.
  const introSpoken = useRef(false);
  useEffect(() => {
    if (!active || !enabled) {
      introSpoken.current = false;
      return;
    }
    if (!introSpoken.current) {
      introSpoken.current = true;
      speak(intro);
    }
  }, [active, enabled, intro, speak]);

  // Resumen de errores del último envío; una lista nueva (otra identidad) se vuelve a leer.
  const lastErrors = useRef<readonly string[] | null | undefined>(undefined);
  useEffect(() => {
    if (submitErrors === lastErrors.current) {
      return;
    }
    lastErrors.current = submitErrors;
    if (active && submitErrors && submitErrors.length > 0) {
      speak(submitResultPhrase({ errorCount: submitErrors.length, firstError: submitErrors[0] }));
    }
  }, [active, submitErrors, speak]);

  const lastMessage = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (liveMessage === lastMessage.current) {
      return;
    }
    lastMessage.current = liveMessage;
    if (active && liveMessage) {
      speak(liveMessage);
    }
  }, [active, liveMessage, speak]);

  const announce = useCallback<FieldAnnouncer>(
    (announcement) => {
      const phrase = announcementPhrase(announcement);
      if (announcement.kind === 'focus') {
        speakDebounced(phrase);
      } else {
        speak(phrase);
      }
    },
    [speak, speakDebounced],
  );

  const formVoice = useMemo<FormVoice>(
    () =>
      active
        ? {
            announceStep: (step) => speak(stepPhrase(step)),
            announceResult: (result) => speak(submitResultPhrase(result)),
          }
        : NOOP_FORM_VOICE,
    [active, speak],
  );

  const content = (
    <FieldAnnouncerProvider announce={active ? announce : null}>{children}</FieldAnnouncerProvider>
  );
  // El control va fijo en la parte inferior de la pantalla (VoiceGuidanceDock);
  // sin dock, queda al final del formulario.
  const showInline = !docked && active && showControl;
  return (
    <FormVoiceContext.Provider value={formVoice}>
      {sensitive ? <SensitiveFields>{content}</SensitiveFields> : content}
      {showInline ? <VoiceGuidanceControl /> : null}
    </FormVoiceContext.Provider>
  );
};

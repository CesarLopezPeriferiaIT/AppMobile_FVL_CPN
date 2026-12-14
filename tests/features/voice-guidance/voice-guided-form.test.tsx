/**
 * Integration of voice guidance with a real form (pilot: patient registration):
 * focus reads the field, errors read the summary, the organization flag hides
 * everything, the user switch persists and sensitive scopes never read options.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { useState } from 'react';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import PatientRegisterScreen from '../../../app/patients/register';
import {
  createPaperTheme,
  lightTheme,
  SegmentedControl,
  TextField,
  ThemeProvider,
} from '../../../src/design-system';
import {
  createTTSService,
  type TTSProvider,
} from '../../../src/features/voice-guidance/application/tts-service';
import type { VoiceGuidanceConfig } from '../../../src/features/voice-guidance/domain/voice-config';
import {
  DEFAULT_VOICE_PREFERENCES,
  type VoicePreferences,
} from '../../../src/features/voice-guidance/domain/voice-preferences';
import type { VoicePreferencesRepository } from '../../../src/features/voice-guidance/infrastructure/voice-guidance-settings';
import { VoiceGuidedForm } from '../../../src/features/voice-guidance';
import { dockVisibleFor } from '../../../src/features/voice-guidance/presentation/voice-guidance-dock';
import { VoiceGuidanceProvider } from '../../../src/features/voice-guidance/presentation/voice-guidance-provider';
import { useVoiceGuidanceStore } from '../../../src/features/voice-guidance/presentation/voice-guidance-store';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn() },
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const ON: VoiceGuidanceConfig = { enabled: true, forms: 'all' };
const OFF: VoiceGuidanceConfig = { enabled: false, forms: 'all' };

const setup = (options: {
  readonly config: VoiceGuidanceConfig;
  readonly stored?: VoicePreferences;
  readonly supported?: boolean;
}) => {
  const spoken: string[] = [];
  const saved: VoicePreferences[] = [];
  const provider: TTSProvider = {
    id: 'native',
    isSupported: async () => options.supported ?? true,
    speak: (text) => {
      spoken.push(text);
    },
    cancel: () => undefined,
    getVoices: async () => [],
  };
  const createService = jest.fn(() =>
    createTTSService({
      provider,
      debounceMs: 0,
      getSettings: () => {
        const state = useVoiceGuidanceStore.getState();
        return { ...state.preferences, screenReaderActive: state.screenReaderActive };
      },
    }),
  );
  const repository: VoicePreferencesRepository = {
    load: async () => options.stored ?? DEFAULT_VOICE_PREFERENCES,
    save: async (preferences) => {
      saved.push(preferences);
    },
  };
  const Wrapper = ({ children }: { readonly children: ReactNode }): ReactElement => (
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <PaperProvider theme={createPaperTheme(lightTheme)}>
          <VoiceGuidanceProvider
            config={options.config}
            createService={createService}
            repository={repository}
          >
            {children}
          </VoiceGuidanceProvider>
        </PaperProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
  return { spoken, saved, createService, Wrapper };
};

const ENABLED: VoicePreferences = { ...DEFAULT_VOICE_PREFERENCES, enabled: true };

describe('Voice guidance in the patient registration form (pilot)', () => {
  beforeEach(() => {
    useVoiceGuidanceStore.setState({
      status: 'disabled',
      preferences: DEFAULT_VOICE_PREFERENCES,
      screenReaderActive: false,
      voices: [],
    });
  });

  it('reads the form title on entry and the field label and format on focus', async () => {
    const { spoken, Wrapper } = setup({ config: ON, stored: ENABLED });
    await render(<PatientRegisterScreen />, { wrapper: Wrapper });
    await screen.findByText('Guía por voz activada');

    await waitFor(() => expect(spoken[0]).toMatch(/^Registro de gestante\. Identificacion/));
    await fireEvent(screen.getByLabelText('Codigo DANE municipio'), 'focus');

    await waitFor(() =>
      expect(spoken[spoken.length - 1]).toBe('Codigo DANE municipio. Formato: 76001.'),
    );
  });

  it('with the organization flag off: no service, no control, no speech', async () => {
    const { spoken, createService, Wrapper } = setup({ config: OFF, stored: ENABLED });
    await render(<PatientRegisterScreen />, { wrapper: Wrapper });

    await fireEvent(screen.getByLabelText('Codigo DANE municipio'), 'focus');

    expect(createService).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Guía por voz')).toBeNull();
    expect(spoken).toEqual([]);
  });

  it('hides the control when the device has no speech engine', async () => {
    const { Wrapper } = setup({ config: ON, stored: ENABLED, supported: false });
    await render(<PatientRegisterScreen />, { wrapper: Wrapper });

    await waitFor(() => expect(useVoiceGuidanceStore.getState().status).toBe('unsupported'));
    expect(screen.queryByLabelText('Guía por voz')).toBeNull();
  });

  it('the switch turns the voice on and off instantly and persists the choice', async () => {
    const { spoken, saved, Wrapper } = setup({ config: ON });
    await render(<PatientRegisterScreen />, { wrapper: Wrapper });
    const toggle = await screen.findByLabelText('Guía por voz');

    await fireEvent(screen.getByLabelText('Codigo DANE municipio'), 'focus');
    await act(async () => undefined);
    expect(spoken).toEqual([]);

    await fireEvent.press(toggle);
    expect(saved[saved.length - 1]?.enabled).toBe(true);
    await waitFor(() => expect(spoken.length).toBeGreaterThan(0));

    await fireEvent.press(screen.getByLabelText('Guía por voz'));
    expect(saved[saved.length - 1]?.enabled).toBe(false);
    const before = spoken.length;
    await fireEvent(screen.getByLabelText('Codigo DANE municipio'), 'focus');
    await act(async () => undefined);
    expect(spoken).toHaveLength(before);
  });
});

describe('Sensitive scope', () => {
  const ClinicalForm = (): ReactElement => {
    const [answer, setAnswer] = useState<'r' | 'n' | null>(null);
    return (
      <VoiceGuidedForm formId="clinical-visit" title="Visita" sensitive>
        <SegmentedControl
          label="VIH Prueba 1"
          options={[
            { value: 'r', label: 'Reactiva' },
            { value: 'n', label: 'No reactiva' },
          ]}
          value={answer}
          onChange={setAnswer}
        />
        <TextField label="Código" sensitive value="" onChangeText={() => undefined} />
      </VoiceGuidedForm>
    );
  };

  it('reads the question but never the selected clinical option', async () => {
    const { spoken, Wrapper } = setup({ config: ON, stored: ENABLED });
    await render(<ClinicalForm />, { wrapper: Wrapper });
    await screen.findByText('Guía por voz activada');

    await fireEvent.press(screen.getByLabelText('Reactiva'));

    await waitFor(() => expect(spoken).toContain('VIH Prueba 1. opción seleccionada.'));
    expect(spoken.join(' ')).not.toContain('Reactiva');
  });

  it('pins the voice guidance control to the bottom of the screen, outside the scroll area', async () => {
    const { Wrapper } = setup({ config: ON, stored: ENABLED });
    await render(<PatientRegisterScreen />, { wrapper: Wrapper });
    await screen.findByText('Guía por voz activada');

    const dock = screen.getByTestId('voice-guidance-dock');
    expect(within(dock).getByLabelText('Guía por voz')).toBeTruthy();
    expect(screen.getAllByLabelText('Guía por voz')).toHaveLength(1);
    // The dock is the last child of the screen container, after the ScrollView.
    const container = dock.parent;
    const siblings = container?.children ?? [];
    expect(siblings[siblings.length - 1]).toBe(dock);
    expect(within(dock).queryByLabelText('Cancelar')).toBeNull();
  });

  it('hides the bar while filling a long form and shows it when reaching the bottom', async () => {
    const { Wrapper } = setup({ config: ON, stored: ENABLED });
    await render(<PatientRegisterScreen />, { wrapper: Wrapper });
    await screen.findByText('Guía por voz activada');
    const scroll = screen.getByTestId('voice-guidance-scroll');
    const scrollTo = (y: number) =>
      fireEvent.scroll(scroll, {
        nativeEvent: {
          contentOffset: { x: 0, y },
          layoutMeasurement: { width: 390, height: 600 },
          contentSize: { width: 390, height: 1600 },
        },
      });

    await scrollTo(0);
    expect(screen.queryByTestId('voice-guidance-dock')).toBeNull();

    await scrollTo(990); // 10 px from the end
    expect(screen.getByTestId('voice-guidance-dock')).toBeTruthy();

    await scrollTo(950); // slightly up: hysteresis keeps it visible
    expect(screen.getByTestId('voice-guidance-dock')).toBeTruthy();

    await scrollTo(300); // back to the middle
    expect(screen.queryByTestId('voice-guidance-dock')).toBeNull();
  });

  it('keeps the bar visible with a screen reader, even mid-form', async () => {
    const { Wrapper } = setup({ config: ON, stored: ENABLED });
    await render(<PatientRegisterScreen />, { wrapper: Wrapper });
    await screen.findByText('Guía por voz activada');
    await fireEvent.scroll(screen.getByTestId('voice-guidance-scroll'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 0 },
        layoutMeasurement: { width: 390, height: 600 },
        contentSize: { width: 390, height: 1600 },
      },
    });
    expect(screen.queryByTestId('voice-guidance-dock')).toBeNull();

    await act(async () => useVoiceGuidanceStore.setState({ screenReaderActive: true }));
    expect(screen.getByTestId('voice-guidance-dock')).toBeTruthy();
  });

  it('without a dock the control stays inline at the end of the form', async () => {
    const { Wrapper } = setup({ config: ON, stored: ENABLED });
    await render(
      <VoiceGuidedForm formId="inline" title="Inline">
        <TextField label="Campo" value="" onChangeText={() => undefined} />
      </VoiceGuidedForm>,
      { wrapper: Wrapper },
    );
    await screen.findByText('Guía por voz activada');

    expect(screen.queryByTestId('voice-guidance-dock')).toBeNull();
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf('"accessibilityLabel":"Guía por voz"')).toBeGreaterThan(
      tree.indexOf('Campo'),
    );
  });
});

describe('Wizard steps, submit summary and sensitive fields', () => {
  const Wizard = ({ errors }: { readonly errors: readonly string[] | null }): ReactElement => (
    <VoiceGuidedForm
      formId="clinical-visit"
      title="Signos vitales"
      instruction="Registre la toma actual"
      step={{ number: 3 }}
      submitErrors={errors}
      sensitive
    >
      <TextField label="Peso" hint="Peso materno actual" value="" onChangeText={() => undefined} />
    </VoiceGuidedForm>
  );

  it('reads "Paso X: name" on entry, the error summary after submit and only labels', async () => {
    const { spoken, Wrapper } = setup({ config: ON, stored: ENABLED });
    const view = await render(<Wizard errors={null} />, { wrapper: Wrapper });

    await waitFor(() => expect(spoken[0]).toBe('Paso 3: Signos vitales. Registre la toma actual.'));

    await fireEvent(screen.getByLabelText('Peso'), 'focus');
    await waitFor(() => expect(spoken[spoken.length - 1]).toBe('Peso.'));

    await view.rerender(<Wizard errors={['Peso: ingrese un valor.', 'Talla: requerido.']} />);
    await waitFor(() =>
      expect(spoken[spoken.length - 1]).toBe('Hay 2 campos por corregir. Peso: ingrese un valor.'),
    );
  });

  it('respects EXPO_PUBLIC_TTS_FORMS: a form outside the list stays silent', async () => {
    const { spoken, Wrapper } = setup({
      config: { enabled: true, forms: ['patient-register'] },
      stored: ENABLED,
    });
    await render(<Wizard errors={null} />, { wrapper: Wrapper });
    await waitFor(() => expect(useVoiceGuidanceStore.getState().status).toBe('ready'));

    await fireEvent(screen.getByLabelText('Peso'), 'focus');
    await act(async () => undefined);

    expect(spoken).toEqual([]);
    expect(screen.queryByLabelText('Guía por voz')).toBeNull();
  });
});

describe('dockVisibleFor (bottom bar visibility)', () => {
  const at = (offsetY: number) => ({ offsetY, layoutHeight: 600, contentHeight: 1600 });

  it('shows the bar within 24 px of the end and when the form fits on screen', () => {
    expect(dockVisibleFor(at(976), false, 72)).toBe(true);
    expect(dockVisibleFor(at(975), false, 72)).toBe(false);
    expect(dockVisibleFor({ offsetY: 0, layoutHeight: 600, contentHeight: 400 }, false, 72)).toBe(
      true,
    );
  });

  it('once visible, hides only after scrolling up more than the bar height', () => {
    expect(dockVisibleFor(at(904), true, 72)).toBe(true); // distance 96 = 24 + 72
    expect(dockVisibleFor(at(903), true, 72)).toBe(false);
  });
});

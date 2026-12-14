/**
 * Backward navigation inside the clinical visit wizard: "Anterior" and the
 * system back gesture go to the previous evaluated step, unsaved changes ask for
 * confirmation, and the first step leaves the visit.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import type { ReactElement } from 'react';
import { Text } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import ClinicalVisitScreen from '../../app/visit/[visitId]/screen/[screenId]';
import { createPaperTheme, lightTheme, ThemeProvider } from '../../src/design-system';
import {
  buildClinicalHeaderSummary,
  getScreenFields,
  type LoadedVisitScreen,
} from '../../src/features/clinical-visit';
import {
  computeDerivedClinicalVariables,
  createClinicalSession,
} from '../../src/features/rules-engine/domain/clinical-rule-evaluator';
import type {
  ConjuntoReglas,
  DatosClinicos,
  ResultadoEvaluacion,
  SesionCPN,
} from '../../src/features/rules-engine/domain/engine/tipos';
import seedRulesJson from '../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';

jest.setTimeout(20_000);

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

const mockLoadVisitScreen = jest.fn();
jest.mock('../../src/features/clinical-visit/infrastructure/visit-services', () => ({
  getVisitOrchestrationService: async () => ({ loadVisitScreen: mockLoadVisitScreen }),
}));

const P01_DATA: DatosClinicos = {
  sospecha_embarazo_confirmada: true,
  solicita_ive: false,
  fecha_nacimiento: '1998-05-15',
  fecha_consulta: '2026-06-15',
  fum: '2026-03-01',
  fum_confiable: true,
};

const buildLoaded = (sesion: SesionCPN): LoadedVisitScreen => {
  const derivadas = computeDerivedClinicalVariables(sesion.datos, SEED_RULES, [], '2026-06-15');
  return {
    visit: {
      id: 'v1',
      episodeId: 'ep-1',
      patientId: 'pat-1',
      codigoCorto: 'CPN-AA11BB',
      nacimientoFecha: '1998-05-15',
      municipioCodigo: '76001',
      pasoActual: sesion.pantallaActual,
      inicioEn: '2026-06-15T10:00:00Z',
      finEn: null,
      parametroVersionFijadaId: 'param-v1',
      contenidoVersionFijadaId: 'rules-v1.0.0',
      sesion,
    },
    reglas: SEED_RULES,
    derivadas,
    header: buildClinicalHeaderSummary({ codigoCorto: 'CPN-AA11BB', derivadas, alertas: [] }),
    canEditScreen: true,
  };
};

const SESSION_AT_P02: SesionCPN = {
  ...createClinicalSession(P01_DATA),
  pantallaActual: 'P02',
  historial: [
    {
      pantalla: 'P01',
      datosIngresados: P01_DATA,
      snapshotDatosAntes: {},
      resultado: {} as ResultadoEvaluacion,
    },
  ],
};

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const RootLayout = (): ReactElement => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <ThemeProvider>
      <PaperProvider theme={createPaperTheme(lightTheme)}>
        <Stack screenOptions={{ headerShown: false }} />
      </PaperProvider>
    </ThemeProvider>
  </SafeAreaProvider>
);

const HistoryScreen = (): ReactElement => <Text>Historia de la gestante</Text>;

const renderVisitAt = async (screenId: string, query = ''): Promise<void> => {
  await renderRouter(
    {
      _layout: RootLayout,
      'patients/history': HistoryScreen,
      'visit/[visitId]/screen/[screenId]': ClinicalVisitScreen,
    },
    { initialUrl: '/patients/history' },
  );
  await screen.findByText('Historia de la gestante');
  router.push(`/visit/v1/screen/${screenId}${query}`);
  await screen.findByText('Evaluar y continuar');
};

describe('Clinical visit backward navigation', () => {
  beforeEach(() => {
    mockLoadVisitScreen.mockReset();
  });

  it('"Anterior" opens the previous evaluated step', async () => {
    mockLoadVisitScreen.mockImplementation(async () => buildLoaded(SESSION_AT_P02));
    await renderVisitAt('P02');

    await fireEvent.press(screen.getByText('Anterior'));

    await waitFor(() =>
      expect(mockLoadVisitScreen).toHaveBeenLastCalledWith(
        expect.objectContaining({ screenId: 'P01' }),
      ),
    );
  });

  it('the system back gesture goes to the previous step instead of leaving the visit', async () => {
    mockLoadVisitScreen.mockImplementation(async () => buildLoaded(SESSION_AT_P02));
    await renderVisitAt('P02');

    router.back();

    await waitFor(() =>
      expect(mockLoadVisitScreen).toHaveBeenLastCalledWith(
        expect.objectContaining({ screenId: 'P01' }),
      ),
    );
    expect(screen.queryByText('Historia de la gestante')).toBeNull();
  });

  it('asks for confirmation before discarding unsaved changes', async () => {
    mockLoadVisitScreen.mockImplementation(async () => buildLoaded(SESSION_AT_P02));
    await renderVisitAt('P02');
    const field = getScreenFields('P02', SEED_RULES, SESSION_AT_P02.datos).find(
      (f) => f.visible && ['number', 'integer', 'string', 'text'].includes(f.schema.tipo),
    );
    if (!field) {
      throw new Error('P02 needs a text or number field for this test');
    }

    await fireEvent.changeText(screen.getByLabelText(field.schema.etiqueta), '7');
    await fireEvent.press(screen.getByText('Anterior'));

    expect(await screen.findByText('Hay cambios sin guardar')).toBeTruthy();
    expect(mockLoadVisitScreen).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByText('Descartar cambios'));
    await waitFor(() =>
      expect(mockLoadVisitScreen).toHaveBeenLastCalledWith(
        expect.objectContaining({ screenId: 'P01' }),
      ),
    );
  });

  it('on the first step there is no "Anterior" and back leaves the visit', async () => {
    mockLoadVisitScreen.mockImplementation(async () =>
      buildLoaded(createClinicalSession(P01_DATA)),
    );
    await renderVisitAt('P01');

    expect(screen.queryByText('Anterior')).toBeNull();
    await fireEvent.press(screen.getByText('Salir de la visita'));

    expect(await screen.findByText('Historia de la gestante')).toBeTruthy();
  });

  it('informs how many steps were re-evaluated after a correction', async () => {
    mockLoadVisitScreen.mockImplementation(async () => buildLoaded(SESSION_AT_P02));
    await renderVisitAt('P02', '?reevaluados=3');

    expect(screen.getByText(/Se reevaluaron 3 pasos/)).toBeTruthy();
  });
});

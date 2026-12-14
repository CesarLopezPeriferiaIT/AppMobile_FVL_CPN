/**
 * RNTL render tests for ClinicalBadge, ClinicalHeaderP00, DynamicFieldInput,
 * and ScreenClinicalAddons across intake (P04-P06) and specialized (P13-P22) screens.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { paperTheme } from '../../../../src/core/theme';
import { ClinicalHeaderP00 } from '../../../../src/features/clinical-visit/presentation/components/clinical-header-p00';
import { DynamicFieldInput } from '../../../../src/features/clinical-visit/presentation/components/dynamic-field-input';
import { ScreenClinicalAddons } from '../../../../src/features/clinical-visit/presentation/components/screen-clinical-addons';
import type {
  ConjuntoReglas,
  VariablesDerivadas,
} from '../../../../src/features/rules-engine/domain/engine/tipos';
import seedRulesJson from '../../../../src/features/rules-engine/infrastructure/seed/reglas_cpn.seed.json';
import { ClinicalBadge } from '../../../../src/shared/components/clinical-badge';

const SEED_RULES = seedRulesJson as unknown as ConjuntoReglas;

const BASE_DERIVADAS: VariablesDerivadas = {
  edad_materna: 28,
  eg_total_dias: 252,
  eg_semanas: 36,
  eg_dias: 0,
  eg_formato: '36s 0d',
  fpp: '2026-07-15',
  fuente_eg: 'FUM',
  trimestre: 3,
  eg_mayor_igual_20: true,
  imc: 41.2,
  clasificacion_imc_adulto: 'Obesidad',
  es_nulipara: false,
  meta_controles: 7,
  edad_materna_riesgo: false,
  tiene_factor_riesgo_obstetrico: false,
  zona_endemica_malaria: false,
  zona_endemica_chagas: false,
  transaminasas_elevadas: true,
  egb_factores_riesgo_presentes: true,
  proxima_cita_semanas: 2,
  conteo_alertas_criticas: 1,
  conteo_alertas_altas: 0,
};

const wrap = (ui: React.ReactElement) => render(<PaperProvider theme={paperTheme}>{ui}</PaperProvider>);

describe('Clinical UI components (RNTL)', () => {
  it('renders ClinicalBadge across all semantic tones and ClinicalHeaderP00', async () => {
    await wrap(
      <>
        <ClinicalBadge tone="critical" label="Critica" />
        <ClinicalBadge tone="warning" label="Alerta" />
        <ClinicalBadge tone="success" label="Normal" />
        <ClinicalBadge tone="info" label="Info" />
        <ClinicalHeaderP00
          screenId="P05"
          summary={{
            codigoCorto: 'CPN-AA11BB',
            edadMaterna: 28,
            egTexto: '36s 0d',
            trimestre: 3,
            riesgoGlobal: 'CRITICO',
            alertasCriticasCount: 2,
            modoEmergencia: false,
          }}
        />
      </>,
    );
    expect(screen.getByText('Critica')).toBeTruthy();
    expect(screen.getByText('CPN-AA11BB · P05')).toBeTruthy();
    expect(screen.getByText('CRITICO (2 criticas)')).toBeTruthy();
  });

  it('renders and updates DynamicFieldInput for boolean, enum, array, and number types', async () => {
    const onBool = jest.fn();
    const onEnum = jest.fn();
    const onArr = jest.fn();
    const onNum = jest.fn();

    await wrap(
      <>
        <DynamicFieldInput
          descriptor={{
            key: 'b',
            visible: true,
            required: true,
            schema: {
              etiqueta: 'Confirmado',
              tipo: 'boolean',
              unidad: null,
              valoresPermitidos: [true, false],
              rangoCaptura: null,
              rangoBloqueante: false,
              obligatoriaEn: ['P01'],
              descripcion: 'Ayuda bool',
            },
          }}
          value={false}
          errorText="Error bool"
          onChange={onBool}
        />
        <DynamicFieldInput
          descriptor={{
            key: 'e',
            visible: true,
            required: false,
            schema: {
              etiqueta: 'Resultado',
              tipo: 'string',
              unidad: null,
              valoresPermitidos: ['Positivo', 'Negativo'],
              rangoCaptura: null,
              rangoBloqueante: false,
              obligatoriaEn: [],
              descripcion: '',
            },
          }}
          value="Negativo"
          onChange={onEnum}
        />
        <DynamicFieldInput
          descriptor={{
            key: 'a',
            visible: true,
            required: false,
            schema: {
              etiqueta: 'Factores',
              tipo: 'array',
              unidad: null,
              valoresPermitidos: ['Fiebre', 'RPM'],
              rangoCaptura: null,
              rangoBloqueante: false,
              obligatoriaEn: [],
              descripcion: '',
            },
          }}
          value={['Fiebre']}
          onChange={onArr}
        />
        <DynamicFieldInput
          descriptor={{
            key: 'n',
            visible: true,
            required: false,
            schema: {
              etiqueta: 'Peso',
              tipo: 'number',
              unidad: 'kg',
              valoresPermitidos: null,
              rangoCaptura: null,
              rangoBloqueante: false,
              obligatoriaEn: [],
              descripcion: 'Peso materno',
              ejemplo: 65,
            },
          }}
          value={65}
          onChange={onNum}
        />
      </>,
    );

    await fireEvent.press(screen.getByText('Si'));
    expect(onBool).toHaveBeenCalledWith(true);

    await fireEvent.press(screen.getByText('Positivo'));
    expect(onEnum).toHaveBeenCalledWith('Positivo');

    await fireEvent.press(screen.getByText('RPM'));
    expect(onArr).toHaveBeenCalledWith(['Fiebre', 'RPM']);

    await fireEvent.changeText(screen.getByLabelText('Peso'), '70.5');
    expect(onNum).toHaveBeenCalledWith(70.5);
  });

  it('renders ScreenClinicalAddons for P04, P05 (AMBER), P06, and specialized screens P13-P22', async () => {
    const cases: readonly [string, Record<string, unknown>][] = [
      ['P04', {}],
      ['P05', {}],
      ['P06', {}],
      ['P13', { doppler_acm_mom: 1.6 }],
      ['P14', { cmv_indicacion: true }],
      ['P15', { municipio_dane: '27001', malaria_signos_gravedad: true }],
      ['P16', { hbv_dna: 250_000 }],
      ['P17', { vph_16_18: true }],
      ['P18', { factores_riesgo_dtn: true }],
      ['P19', { eco_cervicometria_mm: 20, eco_pfe_percentil: 5 }],
      ['P20', { vacuna_virus_vivo_solicitada: true }],
      ['P21', { presentacion_fetal: 'Podalica' }],
      ['P22', { egb_cultivo: 'Positivo' }],
    ];

    for (const [screenId, datos] of cases) {
      const { unmount } = await wrap(
        <ScreenClinicalAddons
          screenId={screenId}
          derivadas={BASE_DERIVADAS}
          datos={datos as never}
          reglas={SEED_RULES}
        />,
      );
      if (screenId === 'P05') {
        expect(screen.getByText('AVISO AMBAR — Parametro institucional')).toBeTruthy();
      }
      await unmount();
    }
  });
});

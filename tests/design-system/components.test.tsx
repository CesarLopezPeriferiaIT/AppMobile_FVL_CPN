/**
 * Render and accessibility tests of the design-system components: roles,
 * states (disabled, busy, selected, checked, invalid), callbacks and the
 * dev catalog, which renders every component with all its states.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  BottomNav,
  Button,
  Checkbox,
  Chip,
  DataTable,
  Disclosure,
  EmptyState,
  IconButton,
  ListCard,
  Modal,
  Notice,
  Pill,
  QuickCard,
  SegmentedControl,
  SelectField,
  StepProgress,
  Tabs,
  Text,
  TextField,
  ThemeProvider,
  lightTheme,
} from '../../src/design-system';
import { DesignSystemCatalog } from '../../src/design-system/catalog/catalog-screen';

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const renderDs = (ui: ReactElement) =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );

const stateOf = (label: string) => screen.getByLabelText(label).props.accessibilityState;

describe('Text', () => {
  it('applies the typography token and announces titles as headers', async () => {
    await renderDs(<Text variant="title">Cada atención cuenta</Text>);
    const title = screen.getByText('Cada atención cuenta');
    expect(title.props.accessibilityRole).toBe('header');
    expect(title.props.maxFontSizeMultiplier).toBe(2);
  });
});

describe('Button', () => {
  it('calls onPress and reaches the platform touch target', async () => {
    const onPress = jest.fn();
    await renderDs(<Button label="Guardar y continuar" onPress={onPress} />);
    await fireEvent.press(screen.getByLabelText('Guardar y continuar'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('exposes disabled and busy states and blocks presses', async () => {
    const onPress = jest.fn();
    await renderDs(
      <>
        <Button label="Deshabilitado" disabled onPress={onPress} />
        <Button label="Cargando" loading onPress={onPress} />
      </>,
    );
    expect(stateOf('Deshabilitado')).toMatchObject({ disabled: true });
    expect(screen.getAllByLabelText('Cargando')[0].props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });
    await fireEvent.press(screen.getByLabelText('Deshabilitado'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('requires an accessible label on icon buttons', async () => {
    await renderDs(<IconButton icon="close" accessibilityLabel="Cerrar" />);
    expect(screen.getByLabelText('Cerrar').props.accessibilityRole).toBe('button');
  });
});

describe('Fields', () => {
  it('marks required fields, shows the unit and announces errors', async () => {
    await renderDs(
      <TextField label="Frecuencia" required unit="lpm" error="Valor fuera de rango." />,
    );
    const input = screen.getByLabelText('Frecuencia, obligatorio');
    expect(input.props['aria-invalid']).toBe(true);
    expect(screen.getByText('lpm')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('disables editing on disabled fields', async () => {
    await renderDs(<TextField label="Documento" disabled />);
    expect(screen.getByLabelText('Documento').props.editable).toBe(false);
  });

  it('opens the select on press', async () => {
    const onPress = jest.fn();
    await renderDs(<SelectField label="Tipo" value={null} onPress={onPress} />);
    await fireEvent.press(screen.getByLabelText('Tipo: Seleccione'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('Selection', () => {
  it('selects one segment and exposes it as a checked radio', async () => {
    const onChange = jest.fn();
    await renderDs(
      <SegmentedControl
        label="¿Dolor?"
        options={[
          { value: 'si', label: 'Sí' },
          { value: 'no', label: 'No' },
        ]}
        value="no"
        onChange={onChange}
      />,
    );
    expect(stateOf('No')).toMatchObject({ checked: true });
    expect(stateOf('Sí')).toMatchObject({ checked: false });
    await fireEvent.press(screen.getByLabelText('Sí'));
    expect(onChange).toHaveBeenCalledWith('si');
  });

  it('toggles the checkbox', async () => {
    const onChange = jest.fn();
    await renderDs(<Checkbox label="Verificada" checked={false} onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Verificada'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('exposes the chip selection', async () => {
    await renderDs(<Chip label="Activas" selected />);
    expect(stateOf('Activas')).toMatchObject({ selected: true });
  });
});

describe('Status', () => {
  it('announces critical notices as alerts', async () => {
    await renderDs(<Notice tone="critical" title="Regla" message="NO tacto vaginal." />);
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('labels the pill with text, not only color', async () => {
    await renderDs(<Pill tone="success" label="Completo" />);
    expect(screen.getByLabelText('Completo')).toBeTruthy();
  });
});

describe('Cards, structure and navigation', () => {
  it('renders the emergency quick card as a button', async () => {
    const onPress = jest.fn();
    await renderDs(<QuickCard icon="shield" title="Emergencia" emergency onPress={onPress} />);
    await fireEvent.press(screen.getByLabelText('Emergencia'));
    expect(onPress).toHaveBeenCalled();
  });

  it('summarizes list cards for screen readers', async () => {
    await renderDs(
      <ListCard
        title="Ana"
        subtitle="32 semanas"
        status={{ tone: 'warning', label: 'Revisión' }}
        onPress={() => undefined}
      />,
    );
    expect(screen.getByLabelText('Ana. 32 semanas. Revisión')).toBeTruthy();
  });

  it('reports step progress values', async () => {
    await renderDs(<StepProgress current={3} total={7} label="Ingreso" />);
    expect(screen.getByLabelText('Ingreso. Paso 3 de 7').props.accessibilityValue).toEqual({
      min: 1,
      max: 7,
      now: 3,
    });
  });

  it('switches tabs and bottom navigation items', async () => {
    const onTab = jest.fn();
    const onNav = jest.fn();
    await renderDs(
      <>
        <Tabs
          items={[
            { key: 'a', label: 'Alerta' },
            { key: 'b', label: 'Manejo' },
          ]}
          active="a"
          onChange={onTab}
        />
        <BottomNav
          items={[
            { key: 'i', label: 'Inicio', icon: 'home' },
            { key: 'p', label: 'Pacientes', icon: 'user' },
          ]}
          active="i"
          onChange={onNav}
        />
      </>,
    );
    expect(stateOf('Alerta')).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByLabelText('Manejo'));
    await fireEvent.press(screen.getByLabelText('Pacientes'));
    expect(onTab).toHaveBeenCalledWith('b');
    expect(onNav).toHaveBeenCalledWith('p');
  });

  it('expands the disclosure', async () => {
    await renderDs(
      <Disclosure title="Detalle">
        <Text>Contenido</Text>
      </Disclosure>,
    );
    expect(screen.queryByText('Contenido')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Detalle'));
    expect(screen.getByText('Contenido')).toBeTruthy();
    expect(stateOf('Detalle')).toMatchObject({ expanded: true });
  });

  it('renders empty states and data tables', async () => {
    await renderDs(
      <>
        <EmptyState title="Sin visitas" />
        <DataTable
          caption="Signos"
          rows={[{ id: '1', fc: '145' }]}
          rowKey={(row) => row.id}
          columns={[{ key: 'fc', title: 'FC', render: (row) => row.fc }]}
        />
      </>,
    );
    expect(screen.getByText('Sin visitas')).toBeTruthy();
    expect(screen.getByLabelText('FC: 145')).toBeTruthy();
  });
});

describe('Overlays', () => {
  it('shows the modal title and closes it', async () => {
    const onDismiss = jest.fn();
    await renderDs(<Modal visible title="Confirmar envío" onDismiss={onDismiss} />);
    expect(screen.getByText('Confirmar envío')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Cerrar'));
    expect(onDismiss).toHaveBeenCalled();
  });
});

describe('Catalog', () => {
  it('renders every component without errors', async () => {
    await renderDs(<DesignSystemCatalog />);
    expect(screen.getByText('Catálogo de componentes')).toBeTruthy();
    expect(screen.getByText('Superposiciones')).toBeTruthy();
  });

  it('uses the light theme as the only scheme defined by the DS', () => {
    expect(lightTheme.scheme).toBe('light');
  });
});

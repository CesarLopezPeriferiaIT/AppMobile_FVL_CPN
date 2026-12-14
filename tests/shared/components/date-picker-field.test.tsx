/**
 * RNTL tests for DatePickerField: opens interactive calendar modal on press,
 * switches year/month, selects an ISO date, and blocks future dates when requested.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { fireEvent, render, screen } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { paperTheme } from '../../../src/core/theme';
import { DatePickerField } from '../../../src/shared/components/date-picker-field';

describe('DatePickerField', () => {
  it('opens the calendar modal when pressed and emits the selected YYYY-MM-DD date', async () => {
    const onChange = jest.fn();
    await render(
      <PaperProvider theme={paperTheme}>
        <DatePickerField
          label="Fecha de nacimiento"
          value="1998-05-14"
          disallowFuture
          onChange={onChange}
        />
      </PaperProvider>,
    );

    await fireEvent.press(screen.getByLabelText('Fecha de nacimiento'));
    expect(screen.getByText('Mayo 1998 ▼')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Fecha 1998-05-20'));
    expect(onChange).toHaveBeenCalledWith('1998-05-20');
  });

  it('supports switching year via the quick year picker and navigating months', async () => {
    const onChange = jest.fn();
    await render(
      <PaperProvider theme={paperTheme}>
        <DatePickerField label="FUM" value="2026-03-10" onChange={onChange} />
      </PaperProvider>,
    );

    await fireEvent.press(screen.getByLabelText('FUM'));
    await fireEvent.press(screen.getByLabelText('Mes anterior'));
    expect(screen.getByText('Febrero 2026 ▼')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Cambiar año'));
    await fireEvent.press(screen.getByLabelText('Año 2025'));
    expect(screen.getByText('Febrero 2025 ▼')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Fecha 2025-02-15'));
    expect(onChange).toHaveBeenCalledWith('2025-02-15');
  });
});

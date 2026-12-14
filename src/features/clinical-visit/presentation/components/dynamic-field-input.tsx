/**
 * Accessible motor-driven input renderer for CPN clinical variables
 * (boolean, integer, number, date, string, enum, and multi-select array).
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';
import { View } from 'react-native';

import {
  Chip,
  FieldLabel,
  FieldMessages,
  makeStyles,
  SegmentedControl,
  TextField,
} from '../../../../design-system';
import { DatePickerField } from '../../../../shared/components/date-picker-field';
import type { ValorClinico } from '../../../rules-engine/domain/engine/tipos';
import type { ScreenFieldDescriptor } from '../../domain/screen-metadata';

type DynamicFieldInputProps = {
  readonly descriptor: ScreenFieldDescriptor;
  readonly value: ValorClinico;
  readonly errorText?: string;
  readonly disabled?: boolean;
  readonly onChange: (nextValue: ValorClinico) => void;
};

type BooleanOption = 'si' | 'no';

const BOOLEAN_OPTIONS: readonly { readonly value: BooleanOption; readonly label: string }[] = [
  { value: 'si', label: 'Si' },
  { value: 'no', label: 'No' },
];

const useStyles = makeStyles((t) => ({
  fieldBlock: {
    gap: t.space['1'],
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.space['1'],
  },
}));

export function DynamicFieldInput({
  descriptor,
  value,
  errorText,
  disabled = false,
  onChange,
}: DynamicFieldInputProps): ReactElement {
  const styles = useStyles();
  const { schema, required } = descriptor;
  // En fechas la unidad es el formato (YYYY-MM-DD): el calendario ya lo resuelve, no se muestra.
  const showUnit = Boolean(schema.unidad) && schema.tipo !== 'date';
  const labelWithUnit = `${schema.etiqueta}${showUnit ? ` (${schema.unidad})` : ''}`;
  const label = `${labelWithUnit}${required ? ' *' : ''}`;

  if (schema.tipo === 'boolean') {
    return (
      <View style={styles.fieldBlock}>
        <SegmentedControl
          label={labelWithUnit}
          required={required}
          options={BOOLEAN_OPTIONS}
          value={value === true ? 'si' : value === false ? 'no' : null}
          disabled={disabled}
          onChange={(option) => onChange(option === 'si')}
        />
        <FieldMessages hint={schema.descripcion || undefined} error={errorText} />
      </View>
    );
  }

  if (schema.tipo === 'array' && schema.valoresPermitidos) {
    const selected = Array.isArray(value) ? value : [];
    const options = schema.valoresPermitidos.filter((v): v is string => typeof v === 'string');
    return (
      <View style={styles.fieldBlock}>
        <FieldLabel label={labelWithUnit} required={required} />
        <View style={styles.chipsWrap}>
          {options.map((option) => {
            const isSelected = selected.includes(option);
            return (
              <Chip
                key={option}
                label={option}
                selected={isSelected}
                groupLabel={labelWithUnit}
                disabled={disabled}
                onPress={() => {
                  const next = isSelected
                    ? selected.filter((item) => item !== option)
                    : [...selected, option];
                  onChange(next);
                }}
              />
            );
          })}
        </View>
        <FieldMessages error={errorText} />
      </View>
    );
  }

  if (schema.valoresPermitidos && schema.valoresPermitidos.length > 0) {
    const options = schema.valoresPermitidos.filter((v): v is string => typeof v === 'string');
    return (
      <View style={styles.fieldBlock}>
        <FieldLabel label={labelWithUnit} required={required} />
        <View style={styles.chipsWrap}>
          {options.map((option) => (
            <Chip
              key={option}
              label={option}
              selected={value === option}
              groupLabel={labelWithUnit}
              disabled={disabled}
              onPress={() => onChange(option)}
            />
          ))}
        </View>
        <FieldMessages error={errorText} />
      </View>
    );
  }

  if (schema.tipo === 'date') {
    const dateValue = typeof value === 'string' ? value : '';
    return (
      <DatePickerField
        label={label}
        value={dateValue}
        placeholder={schema.ejemplo !== undefined ? String(schema.ejemplo) : 'AAAA-MM-DD'}
        helperText={schema.descripcion || undefined}
        errorText={errorText}
        disabled={disabled}
        disallowFuture={Boolean(schema.noFutura)}
        accessibilityLabel={schema.etiqueta}
        onChange={(iso) => onChange(iso.trim() ? iso : null)}
      />
    );
  }

  const isNumeric = schema.tipo === 'number' || schema.tipo === 'integer';
  const stringValue = value === null || value === undefined ? '' : String(value);

  return (
    <TextField
      label={schema.etiqueta}
      required={required}
      unit={schema.unidad ?? undefined}
      hint={schema.descripcion || undefined}
      error={errorText}
      value={stringValue}
      disabled={disabled}
      keyboardType={isNumeric ? 'decimal-pad' : 'default'}
      placeholder={schema.ejemplo !== undefined ? String(schema.ejemplo) : undefined}
      onChangeText={(text) => {
        if (!text.trim()) {
          onChange(null);
          return;
        }
        if (isNumeric) {
          const parsed = Number(text.replace(',', '.'));
          onChange(Number.isFinite(parsed) ? parsed : text);
          return;
        }
        onChange(text);
      }}
      accessibilityLabel={schema.etiqueta}
    />
  );
}

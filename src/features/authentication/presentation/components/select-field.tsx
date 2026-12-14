/**
 * Labeled selector of the registration form, with its inline error; the options open in a
 * sheet. Styled as a design system field (label, control, error) with tokens.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { useState, type ReactElement } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import {
  ErrorText,
  Icon,
  makeStyles,
  Text,
  useFieldEvents,
  useTheme,
} from '../../../../design-system';
import { SelectOptionsSheet, type SelectOption } from './select-options-sheet';

export type SelectFieldProps<T extends string | number> = {
  readonly label: string;
  readonly value: T | null;
  readonly options: readonly SelectOption<T>[];
  readonly onSelect: (value: T) => void;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly error?: string | null;
};

const useStyles = makeStyles((t) => ({
  field: {
    gap: t.component.field.gap,
  },
  input: {
    minHeight: Math.max(t.component.field.minHeight, t.touchMin),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.component.field.gap,
    paddingHorizontal: t.component.field.paddingX,
    borderRadius: t.component.field.radius,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.component.field.border.default,
    backgroundColor: t.component.field.bg.default,
  },
  inputError: {
    borderColor: t.component.field.border.invalid,
  },
  inputDisabled: {
    borderColor: t.component.field.border.disabled,
    backgroundColor: t.component.field.bg.disabled,
  },
  value: {
    flex: 1,
  },
}));

export const SelectField = <T extends string | number>({
  label,
  value,
  options,
  onSelect,
  disabled = false,
  loading = false,
  error = null,
}: SelectFieldProps<T>): ReactElement => {
  const theme = useTheme();
  const styles = useStyles();
  const [isOpen, setOpen] = useState(false);
  const events = useFieldEvents();
  const selected = options.find((option) => option.value === value)?.label ?? null;
  const isDisabled = disabled || loading || options.length === 0;

  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <Pressable
        onPress={() => {
          setOpen(true);
          events.focus({ label });
          events.error(label, error);
        }}
        disabled={isDisabled}
        style={[styles.input, error ? styles.inputError : null, isDisabled && styles.inputDisabled]}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={selected ? { text: selected } : undefined}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
      >
        <Text
          variant="body"
          tone={selected ? 'primary' : 'secondary'}
          style={styles.value}
          numberOfLines={1}
        >
          {selected ?? label}
        </Text>
        {loading ? (
          <ActivityIndicator size="small" color={theme.color.bg.brand} />
        ) : (
          <Icon name="chevronDown" size="md" tone="secondary" />
        )}
      </Pressable>
      {error ? <ErrorText message={error} /> : null}
      <SelectOptionsSheet
        visible={isOpen}
        title={label}
        value={value}
        options={options}
        onSelect={(next) => {
          onSelect(next);
          const option = options.find((item) => item.value === next);
          if (option) {
            events.select(label, option.label);
          }
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
};

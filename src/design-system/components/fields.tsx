/**
 * Capture fields of the DS: TextField (label, required mark, unit, hint, error,
 * disabled, multiline), SearchField and SelectField. Labels are always visible,
 * the unit stays next to the value and errors are announced next to the field.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactElement,
} from 'react';
import {
  Pressable,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { makeStyles, useTheme } from '../theme/theme-provider';
import { focusRingStyle, useFocusRing } from './button';
import { useFieldEvents } from './field-announcer';
import { Icon, MAX_FONT_SCALE, Text } from './text';

const useFieldStyles = makeStyles((t) => ({
  field: { gap: t.component.field.gap, alignSelf: 'stretch' },
  control: {
    minHeight: Math.max(t.component.field.minHeight, t.touchMin),
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.component.field.gap,
    paddingHorizontal: t.component.field.paddingX,
    borderRadius: t.component.field.radius,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.component.field.border.default,
    backgroundColor: t.component.field.bg.default,
  },
  multiline: { minHeight: t.size.textareaMin, alignItems: 'flex-start' },
  focused: { borderColor: t.component.field.border.focus, ...focusRingStyle(t) },
  invalid: { borderColor: t.component.field.border.invalid },
  disabled: {
    borderColor: t.component.field.border.disabled,
    backgroundColor: t.component.field.bg.disabled,
  },
  input: {
    ...t.text.body,
    flex: 1,
    color: t.color.text.primary,
    paddingVertical: t.space['3'],
  },
  inputMultiline: { textAlignVertical: 'top' },
}));

export type FieldMetaProps = {
  readonly label: string;
  readonly required?: boolean;
  readonly hint?: string;
  readonly error?: string | null;
};

export const FieldLabel = ({ label, required }: Pick<FieldMetaProps, 'label' | 'required'>) => (
  <Text variant="label">
    {label}
    {required ? ' *' : ''}
  </Text>
);

export const FieldMessages = ({ hint, error }: Pick<FieldMetaProps, 'hint' | 'error'>) => (
  <>
    {hint && !error ? (
      <Text variant="caption" tone="secondary">
        {hint}
      </Text>
    ) : null}
    {error ? <ErrorText message={error} /> : null}
  </>
);

export const ErrorText = ({ message }: { readonly message: string }): ReactElement => (
  <Text variant="small" tone="critical" accessibilityRole="alert" accessibilityLiveRegion="polite">
    {message}
  </Text>
);

export type TextFieldProps = Omit<TextInputProps, 'style' | 'editable'> &
  FieldMetaProps & {
    readonly unit?: string;
    readonly disabled?: boolean;
    readonly leadingIcon?: 'search';
    readonly style?: StyleProp<ViewStyle>;
    /** Sensitive data (PIN, codes, personal data): guidance never reveals its value. */
    readonly sensitive?: boolean;
  };

export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(
  (
    {
      label,
      required,
      hint,
      error,
      unit,
      disabled = false,
      leadingIcon,
      multiline,
      style,
      onFocus,
      onBlur,
      accessibilityHint,
      sensitive = false,
      ...input
    },
    ref,
  ) => {
    const theme = useTheme();
    const styles = useFieldStyles();
    const [focused, setFocused] = useState(false);
    const events = useFieldEvents(sensitive || Boolean(input.secureTextEntry));
    return (
      <View style={[styles.field, style]}>
        <FieldLabel label={label} required={required} />
        <View
          style={[
            styles.control,
            multiline ? styles.multiline : null,
            error ? styles.invalid : null,
            disabled ? styles.disabled : null,
            focused ? styles.focused : null,
          ]}
        >
          {leadingIcon ? <Icon name={leadingIcon} tone="secondary" /> : null}
          <TextInput
            ref={ref}
            editable={!disabled}
            multiline={multiline}
            accessibilityLabel={required ? `${label}, obligatorio` : label}
            accessibilityHint={error ?? accessibilityHint ?? hint}
            accessibilityState={{ disabled }}
            aria-invalid={Boolean(error)}
            placeholderTextColor={theme.color.text.secondary}
            selectionColor={theme.color.bg.brand}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            onFocus={(event) => {
              setFocused(true);
              events.focus({
                label,
                required,
                hint: error ? null : hint,
                format: input.placeholder,
              });
              if (error) {
                events.error(label, error);
              }
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              events.error(label, error);
              onBlur?.(event);
            }}
            style={[styles.input, multiline ? styles.inputMultiline : null]}
            {...input}
          />
          {unit ? (
            <Text variant="caption" tone="secondary" importantForAccessibility="no">
              {unit}
            </Text>
          ) : null}
        </View>
        <FieldMessages hint={hint} error={error} />
      </View>
    );
  },
);
TextField.displayName = 'TextField';

export type SearchFieldProps = Omit<TextFieldProps, 'leadingIcon' | 'unit'>;

export const SearchField = forwardRef<ComponentRef<typeof TextInput>, SearchFieldProps>(
  (props, ref) => <TextField ref={ref} leadingIcon="search" returnKeyType="search" {...props} />,
);
SearchField.displayName = 'SearchField';

export type SelectFieldProps = FieldMetaProps & {
  readonly value: string | null;
  readonly placeholder?: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly sensitive?: boolean;
};

export const SelectField = ({
  label,
  required,
  hint,
  error,
  value,
  placeholder = 'Seleccione',
  onPress,
  disabled = false,
  style,
  sensitive = false,
}: SelectFieldProps): ReactElement => {
  const styles = useFieldStyles();
  const { focused, focusHandlers } = useFocusRing();
  const events = useFieldEvents(sensitive);
  const previousValue = useRef(value);
  // Anuncia la opción elegida en la lista: el valor cambia al cerrar la hoja de opciones.
  useEffect(() => {
    if (previousValue.current !== value && value) {
      events.select(label, value);
    }
    previousValue.current = value;
  }, [value, label, events]);
  return (
    <View style={[styles.field, style]}>
      <FieldLabel label={label} required={required} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}${required ? ', obligatorio' : ''}: ${value ?? placeholder}`}
        accessibilityHint={error ?? hint ?? 'Abre la lista de opciones'}
        accessibilityState={{ disabled, expanded: false }}
        disabled={disabled}
        onPress={onPress}
        {...focusHandlers}
        style={[
          styles.control,
          error ? styles.invalid : null,
          disabled ? styles.disabled : null,
          focused ? styles.focused : null,
        ]}
      >
        <Text variant="body" tone={value ? 'primary' : 'secondary'} style={styles.input}>
          {value ?? placeholder}
        </Text>
        <Icon name="chevronDown" tone="brand" />
      </Pressable>
      <FieldMessages hint={hint} error={error} />
    </View>
  );
};

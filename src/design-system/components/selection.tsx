/**
 * Explicit selection controls of the DS: SegmentedControl (single choice, e.g.
 * Sí / No), Checkbox (with optional description) and Chip (filters). Selection
 * never depends on color alone: weight, border and state are also announced.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { ReactElement } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles, useTheme } from '../theme/theme-provider';
import { focusRingStyle, useFocusRing } from './button';
import { useFieldEvents } from './field-announcer';
import { FieldLabel, FieldMessages } from './fields';
import { Icon, Text } from './text';

const useSelectionStyles = makeStyles((t) => ({
  group: { gap: t.space['2'], alignSelf: 'stretch' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space['2'] },
  segment: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: t.size.control,
    minHeight: Math.max(t.size.control, t.touchMin),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: t.space['2'],
    borderRadius: t.radius.sm,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.component.selection.border.default,
    backgroundColor: t.component.selection.bg.default,
  },
  segmentSelected: {
    borderWidth: t.borderWidth.thick,
    borderColor: t.component.selection.border.selected,
    backgroundColor: t.component.selection.bg.selected,
  },
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['3'],
    minHeight: t.touchMin,
    paddingVertical: t.space['2'],
  },
  box: {
    width: t.size.checkbox,
    height: t.size.checkbox,
    borderRadius: t.radius.sm / 2,
    borderWidth: t.borderWidth.thick,
    borderColor: t.color.border.brand,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.color.bg.surface,
  },
  boxChecked: { backgroundColor: t.color.bg.brand },
  checkText: { flex: 1 },
  chip: {
    minHeight: t.touchMin,
    paddingHorizontal: t.space['3'],
    justifyContent: 'center',
    borderRadius: t.radius.full,
    borderWidth: t.borderWidth.hairline,
  },
  disabled: { opacity: t.opacity.disabled },
  focus: focusRingStyle(t),
}));

export type SegmentedOption<V extends string> = { readonly value: V; readonly label: string };

export type SegmentedControlProps<V extends string> = {
  readonly label: string;
  readonly options: readonly SegmentedOption<V>[];
  readonly value: V | null;
  readonly onChange: (value: V) => void;
  readonly required?: boolean;
  readonly error?: string | null;
  readonly disabled?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly sensitive?: boolean;
};

const Segment = ({
  label,
  selected,
  disabled,
  onPress,
}: {
  readonly label: string;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
}) => {
  const styles = useSelectionStyles();
  const { focused, focusHandlers } = useFocusRing();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      {...focusHandlers}
      style={[
        styles.segment,
        selected ? styles.segmentSelected : null,
        disabled ? styles.disabled : null,
        focused ? styles.focus : null,
      ]}
    >
      <Text variant={selected ? 'bodyStrong' : 'body'} align="center">
        {label}
      </Text>
    </Pressable>
  );
};

export const SegmentedControl = <V extends string>({
  label,
  options,
  value,
  onChange,
  required,
  error,
  disabled = false,
  style,
  sensitive = false,
}: SegmentedControlProps<V>): ReactElement => {
  const styles = useSelectionStyles();
  const events = useFieldEvents(sensitive);
  return (
    <View style={[styles.group, style]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <FieldLabel label={label} required={required} />
      <View style={styles.row}>
        {options.map((option) => (
          <Segment
            key={option.value}
            label={option.label}
            selected={option.value === value}
            disabled={disabled}
            onPress={() => {
              onChange(option.value);
              events.select(label, option.label);
            }}
          />
        ))}
      </View>
      <FieldMessages error={error} />
    </View>
  );
};

export type CheckboxProps = {
  readonly label: string;
  readonly description?: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly disabled?: boolean;
  readonly style?: StyleProp<ViewStyle>;
};

export const Checkbox = ({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  style,
}: CheckboxProps): ReactElement => {
  const theme = useTheme();
  const styles = useSelectionStyles();
  const { focused, focusHandlers } = useFocusRing();
  const events = useFieldEvents();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={description ? `${label}. ${description}` : label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => {
        onChange(!checked);
        events.toggle(label, !checked);
      }}
      {...focusHandlers}
      style={[styles.check, disabled ? styles.disabled : null, style]}
    >
      <View style={[styles.box, checked ? styles.boxChecked : null, focused ? styles.focus : null]}>
        {checked ? <Icon name="check" size="xs" color={theme.color.text.onBrand} /> : null}
      </View>
      <View style={styles.checkText}>
        <Text variant="body">{label}</Text>
        {description ? (
          <Text variant="caption" tone="secondary">
            {description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
};

export type ChipProps = {
  readonly label: string;
  readonly selected?: boolean;
  readonly onPress?: () => void;
  readonly disabled?: boolean;
  /** Question the chip answers (chips used as options): enables the selection announcement. */
  readonly groupLabel?: string;
};

export const Chip = ({
  label,
  selected = false,
  onPress,
  disabled = false,
  groupLabel,
}: ChipProps) => {
  const theme = useTheme();
  const styles = useSelectionStyles();
  const { focused, focusHandlers } = useFocusRing();
  const events = useFieldEvents();
  const chip = theme.component.chip;
  const state = selected ? 'selected' : 'default';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => {
        onPress?.();
        if (groupLabel && !selected) {
          events.select(groupLabel, label);
        }
      }}
      {...focusHandlers}
      style={[
        styles.chip,
        { backgroundColor: chip.bg[state], borderColor: chip.border[state] },
        disabled ? styles.disabled : null,
        focused ? styles.focus : null,
      ]}
    >
      <Text variant="small" style={{ color: chip.fg[state] }}>
        {label}
      </Text>
    </Pressable>
  );
};

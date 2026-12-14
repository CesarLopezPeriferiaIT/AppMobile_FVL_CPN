/**
 * Actions of the DS: Button (primary, accent, secondary, danger, ghost),
 * IconButton and TextButton. Every action reaches the platform touch target
 * (44 pt iOS, 48 dp Android), shows a visible focus ring (3 px #377E9C) and
 * exposes disabled and busy states to assistive technologies.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { useState, type ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import type { Theme } from '../theme/theme';
import { makeStyles, useTheme } from '../theme/theme-provider';
import { Icon, Text, type IconName } from './text';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'danger' | 'ghost';

export const useFocusRing = () => {
  const [focused, setFocused] = useState(false);
  return {
    focused,
    focusHandlers: { onFocus: () => setFocused(true), onBlur: () => setFocused(false) },
  };
};

export const focusRingStyle = (theme: Theme): ViewStyle => ({
  outlineColor: theme.color.border.focus,
  outlineWidth: theme.borderWidth.focus,
  outlineOffset: theme.borderWidth.thick,
  outlineStyle: 'solid',
});

type BaseActionProps = Omit<PressableProps, 'children' | 'style'> & {
  readonly style?: StyleProp<ViewStyle>;
};

export type ButtonProps = BaseActionProps & {
  readonly label: string;
  readonly variant?: ButtonVariant;
  readonly icon?: IconName;
  readonly fullWidth?: boolean;
  readonly loading?: boolean;
};

const useButtonStyles = makeStyles((t) => ({
  base: {
    minHeight: Math.max(t.component.button.minHeight, t.touchMin),
    paddingHorizontal: t.component.button.paddingX,
    paddingVertical: t.component.button.paddingY,
    borderRadius: t.buttonRadius,
    borderWidth: t.borderWidth.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.component.button.gap,
    alignSelf: 'flex-start',
  },
  full: { alignSelf: 'stretch' },
  disabled: { opacity: t.component.button.disabledOpacity },
  focus: focusRingStyle(t),
}));

export const Button = ({
  label,
  variant = 'primary',
  icon,
  fullWidth = false,
  loading = false,
  disabled,
  style,
  accessibilityHint,
  ...pressable
}: ButtonProps): ReactElement => {
  const theme = useTheme();
  const styles = useButtonStyles();
  const { focused, focusHandlers } = useFocusRing();
  const palette = theme.component.button[variant];
  const inactive = Boolean(disabled) || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      {...focusHandlers}
      {...pressable}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: pressed ? palette.bg.pressed : palette.bg.default,
          borderColor: palette.border,
        },
        fullWidth ? styles.full : null,
        inactive ? styles.disabled : null,
        focused ? styles.focus : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} accessibilityLabel={label} />
      ) : icon ? (
        <Icon name={icon} size="sm" color={palette.fg} />
      ) : null}
      <Text variant="bodyStrong" style={{ color: palette.fg }}>
        {label}
      </Text>
    </Pressable>
  );
};

export type IconButtonProps = BaseActionProps & {
  readonly icon: IconName;
  // Obligatorio: los botones de ícono no tienen texto visible.
  readonly accessibilityLabel: string;
  readonly tone?: 'default' | 'onBrand';
};

const useIconButtonStyles = makeStyles((t) => ({
  base: {
    width: t.touchMin,
    height: t.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.color.border.subtle,
    backgroundColor: t.color.bg.surface,
  },
  onBrand: {
    borderColor: t.color.bg.onBrandSubtle,
    backgroundColor: t.color.bg.onBrandSubtle,
  },
  pressed: { backgroundColor: t.color.bg.subtle },
  disabled: { opacity: t.opacity.disabled },
  focus: focusRingStyle(t),
}));

export const IconButton = ({
  icon,
  accessibilityLabel,
  tone = 'default',
  disabled,
  style,
  ...pressable
}: IconButtonProps): ReactElement => {
  const styles = useIconButtonStyles();
  const { focused, focusHandlers } = useFocusRing();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      {...focusHandlers}
      {...pressable}
      style={({ pressed }) => [
        styles.base,
        tone === 'onBrand' ? styles.onBrand : null,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
        focused ? styles.focus : null,
        style,
      ]}
    >
      <Icon name={icon} size="md" tone={tone === 'onBrand' ? 'onBrand' : 'brand'} />
    </Pressable>
  );
};

export type TextButtonProps = BaseActionProps & {
  readonly label: string;
  readonly tone?: 'brand' | 'onBrand' | 'critical';
};

const useTextButtonStyles = makeStyles((t) => ({
  base: { minHeight: t.touchMin, justifyContent: 'center', alignSelf: 'flex-start' },
  label: { textDecorationLine: 'underline' },
  disabled: { opacity: t.opacity.disabled },
  focus: focusRingStyle(t),
}));

export const TextButton = ({
  label,
  tone = 'brand',
  disabled,
  style,
  ...pressable
}: TextButtonProps): ReactElement => {
  const styles = useTextButtonStyles();
  const { focused, focusHandlers } = useFocusRing();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      {...focusHandlers}
      {...pressable}
      style={[styles.base, disabled ? styles.disabled : null, focused ? styles.focus : null, style]}
    >
      <View>
        <Text variant="label" tone={tone} style={styles.label}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
};

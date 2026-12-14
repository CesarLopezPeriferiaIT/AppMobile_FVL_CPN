/**
 * Text and Icon primitives. Text maps the DS typography roles (title 27/1.2,
 * body 16-17/1.45, label 14/1.4, caption 12) and semantic text colors; it keeps
 * the device font scale up to 200 %, as the DS requires.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactElement } from 'react';
import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import type { TextVariant, Theme } from '../theme/theme';
import { useTheme } from '../theme/theme-provider';

export type TextTone =
  | 'primary'
  | 'secondary'
  | 'brand'
  | 'onBrand'
  | 'onBrandMuted'
  | 'onAccent'
  | 'onCritical'
  | 'critical'
  | 'warning'
  | 'success'
  | 'info';

// El DS se valida al 100 %, 150 % y 200 % del tamaño de texto.
export const MAX_FONT_SCALE = 2;

export const resolveTextColor = (theme: Theme, tone: TextTone): string => {
  switch (tone) {
    case 'critical':
    case 'warning':
    case 'success':
    case 'info':
      return theme.color.status[tone].fg;
    default:
      return theme.color.text[tone];
  }
};

export type TextProps = NativeTextProps & {
  readonly variant?: TextVariant;
  readonly tone?: TextTone;
  readonly align?: 'left' | 'center' | 'right';
  readonly uppercase?: boolean;
};

export const Text = ({
  variant = 'body',
  tone = 'primary',
  align,
  uppercase,
  style,
  maxFontSizeMultiplier = MAX_FONT_SCALE,
  ...props
}: TextProps): ReactElement => {
  const theme = useTheme();
  const isHeading = variant === 'display' || variant === 'title' || variant === 'titleMd';
  return (
    <NativeText
      accessibilityRole={isHeading ? 'header' : props.accessibilityRole}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[
        theme.text[variant],
        { color: resolveTextColor(theme, tone) },
        align ? { textAlign: align } : null,
        uppercase || variant === 'kicker' ? { textTransform: 'uppercase' } : null,
        style,
      ]}
      {...props}
    />
  );
};

type MciName = keyof typeof MaterialCommunityIcons.glyphMap;

// Íconos del DS (trazo 24 × 24) y su equivalente en MaterialCommunityIcons.
export const DS_ICONS = {
  home: 'home-outline',
  folder: 'folder-outline',
  plus: 'plus',
  heart: 'heart-outline',
  shield: 'shield-alert-outline',
  headset: 'headset',
  clipboard: 'clipboard-text-outline',
  check: 'check-circle-outline',
  clock: 'clock-outline',
  search: 'magnify',
  activity: 'pulse',
  user: 'account-outline',
  chart: 'chart-line',
  baby: 'baby-face-outline',
  sync: 'sync',
  book: 'book-open-variant',
  info: 'information-outline',
  close: 'close',
  leaf: 'leaf',
  layers: 'layers-outline',
  exit: 'logout',
  eye: 'eye-outline',
  phone: 'phone-outline',
  back: 'chevron-left',
  backAndroid: 'arrow-left',
  chevronDown: 'chevron-down',
  chevronRight: 'chevron-right',
  offline: 'cloud-off-outline',
  warning: 'alert-outline',
} as const satisfies Record<string, MciName>;

export type DsIconName = keyof typeof DS_ICONS;
export type IconName = DsIconName | MciName;
export type IconSize = 'xs' | 'sm' | 'md' | 'xl';

export const toGlyph = (name: IconName): MciName =>
  name in DS_ICONS ? DS_ICONS[name as DsIconName] : (name as MciName);

export type IconProps = {
  readonly name: IconName;
  readonly size?: IconSize;
  readonly tone?: TextTone | 'muted';
  readonly color?: string;
  readonly accessibilityLabel?: string;
};

export const Icon = ({
  name,
  size = 'sm',
  tone = 'primary',
  color,
  accessibilityLabel,
}: IconProps): ReactElement => {
  const theme = useTheme();
  const sizes = {
    xs: theme.size.iconXs,
    sm: theme.size.iconSm,
    md: theme.size.iconMd,
    xl: theme.size.iconXl,
  };
  const resolved =
    color ?? (tone === 'muted' ? theme.color.icon.muted : resolveTextColor(theme, tone));
  return (
    <MaterialCommunityIcons
      name={toGlyph(name)}
      size={sizes[size]}
      color={resolved}
      accessibilityLabel={accessibilityLabel}
      accessible={Boolean(accessibilityLabel)}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
    />
  );
};

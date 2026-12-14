/**
 * @deprecated Compatibility layer for the legacy color keys. Use `useTheme().color`
 * from `src/design-system`. Every value is an alias of a semantic token.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 2.0.0
 */

import { lightTheme } from '../../design-system/theme/theme';

const { color } = lightTheme;

export const colors = {
  primary: color.bg.brand,
  primaryDark: color.bg.brandHover,
  accent: color.bg.accent,
  background: color.bg.subtle,
  surface: color.bg.surface,
  text: color.text.primary,
  textSecondary: color.text.secondary,
  onPrimary: color.text.onBrand,
  shadow: color.shadow,
  border: color.border.subtle,
  inputBorder: color.border.default,
  critical: color.status.critical.fg,
  criticalBg: color.status.critical.bg,
  warning: color.status.warning.fg,
  warningBg: color.status.warning.bg,
  success: color.status.success.fg,
  successBg: color.status.success.bg,
  info: color.status.info.fg,
  infoBg: color.status.info.bg,
  authBackground: color.bg.canvas,
  authAction: color.bg.brand,
  authOnAction: color.text.onBrand,
  authText: color.text.primary,
  authPlaceholder: color.text.secondary,
  authOutline: color.border.subtle,
  authVersion: color.bg.brandHover,
  authError: color.status.critical.fg,
  authPinError: color.status.critical.fg,
  authPinPlaceholder: color.border.default,
  emergency: color.status.critical.fg,
  emergencyDark: color.bg.criticalStrong,
  emergencyRing: color.border.subtle,
  emergencyRingDark: color.border.default,
} as const;

// [NO DEFINIDO EN DS] El DS no tiene degradados; la cabecera usa petróleo → petróleo hover.
export const headerGradient = {
  colors: [color.bg.brand, color.bg.brandHover],
  locations: [0, 0.55],
} as const;

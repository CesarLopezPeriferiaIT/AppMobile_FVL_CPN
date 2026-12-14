/**
 * @deprecated Compatibility layer. Read tokens from `src/design-system` (`useTheme`,
 * `makeStyles`) instead. Every value here is an alias of the generated tokens; no literals.
 *
 * @author Arquitectura Software FVL
 * @version 2.0.0
 */

import { lightTheme } from '../../design-system/theme/theme';
import { tokens } from '../../design-system/tokens/tokens.generated';

const { color } = lightTheme;
const { primitive } = tokens;

export const designTokens = {
  brand: {
    primary: color.bg.brand,
    primaryHover: color.bg.brandHover,
    accent: color.bg.accent,
    background: color.bg.subtle,
    mobileCanvas: color.bg.canvas,
    surface: color.bg.surface,
    text: color.text.primary,
    muted: color.text.secondary,
    border: color.border.subtle,
    inputBorder: color.border.default,
  },
  semantic: {
    critical: {
      text: color.status.critical.fg,
      background: color.status.critical.bg,
      banner: color.bg.criticalStrong,
    },
    warning: { text: color.status.warning.fg, background: color.status.warning.bg },
    success: { text: color.status.success.fg, background: color.status.success.bg },
    info: { text: color.status.info.fg, background: color.status.info.bg },
  },
  spacing: {
    xs: primitive.space['1'],
    sm: primitive.space['2'],
    md: primitive.space['3'],
    lg: primitive.space['4'],
    xl: primitive.space['5'],
    xxl: primitive.space['6'],
    xxxl: primitive.space['8'],
    section: primitive.space['10'],
  },
  radius: {
    input: primitive.radius.sm,
    buttonIos: tokens.platform.ios.buttonRadius,
    buttonAndroid: tokens.platform.android.buttonRadius,
    card: primitive.radius.lg,
  },
  controls: {
    primaryMinHeight: primitive.size.control,
    minTouchTargetIos: tokens.platform.ios.touchMin,
    minTouchTargetAndroid: tokens.platform.android.touchMin,
  },
  typography: {
    headingFamily: primitive.font.family.headingSemibold,
    headingRegularFamily: primitive.font.family.headingRegular,
    bodyFamily: primitive.font.family.bodyRegular,
    bodyBoldFamily: primitive.font.family.bodyBold,
    titleSize: primitive.font.size['27'],
    bodySize: primitive.font.size['16'],
    labelSize: primitive.font.size['14'],
    secondarySize: primitive.font.size['12'],
  },
} as const;

export type SemanticTone = keyof typeof designTokens.semantic;

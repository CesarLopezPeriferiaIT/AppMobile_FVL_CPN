/**
 * react-native-paper MD3 theme derived from the semantic tokens, so Paper
 * primitives (Portal, ActivityIndicator, remaining Dialogs) follow the DS.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

import type { Theme } from './theme';

export const createPaperTheme = (theme: Theme): MD3Theme => ({
  ...MD3LightTheme,
  roundness: theme.radius.sm,
  colors: {
    ...MD3LightTheme.colors,
    primary: theme.color.bg.brand,
    onPrimary: theme.color.text.onBrand,
    primaryContainer: theme.color.bg.accent,
    onPrimaryContainer: theme.color.text.onAccent,
    secondary: theme.color.bg.brandHover,
    onSecondary: theme.color.text.onBrand,
    secondaryContainer: theme.color.status.info.bg,
    onSecondaryContainer: theme.color.text.primary,
    error: theme.color.status.critical.fg,
    onError: theme.color.text.onCritical,
    errorContainer: theme.color.status.critical.bg,
    onErrorContainer: theme.color.status.critical.fg,
    background: theme.color.bg.canvas,
    onBackground: theme.color.text.primary,
    surface: theme.color.bg.surface,
    onSurface: theme.color.text.primary,
    surfaceVariant: theme.color.bg.subtle,
    onSurfaceVariant: theme.color.text.secondary,
    outline: theme.color.border.default,
    outlineVariant: theme.color.border.subtle,
    shadow: theme.color.shadow,
    backdrop: theme.color.bg.overlay,
  },
});

/**
 * Public surface of the FVL design system (AP Design System v2): tokens, theme
 * and components. App code imports only from here.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

export { tokens, type Tokens } from './tokens/tokens.generated';
export {
  createTheme,
  lightTheme,
  themes,
  type ColorScheme,
  type ElevationLevel,
  type TextVariant,
  type Theme,
  type ThemePlatform,
} from './theme/theme';
export { ThemeProvider, makeStyles, useTheme } from './theme/theme-provider';
export { createPaperTheme } from './theme/paper-theme';
export { contrastRatio } from './tokens/contrast';
export * from './components';

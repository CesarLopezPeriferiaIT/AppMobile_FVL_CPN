/**
 * Runtime theme built from the generated design tokens. Resolves the platform
 * tokens (iOS 44 pt / 17 pt / radius 13, Android 48 dp / 16 sp / radius 24) and
 * converts DTCG values into React Native style values (absolute line heights,
 * shadow props). Screens and components consume semantic tokens only.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { Platform, type TextStyle, type ViewStyle } from 'react-native';

import { tokens } from '../tokens/tokens.generated';

type TypographyToken = {
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly letterSpacing: number;
};

type ElevationToken = {
  readonly color: string;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly blur: number;
  readonly opacity: number;
  readonly elevation: number;
};

export type TextVariant = keyof typeof tokens.semantic.typography;
export type ElevationLevel = keyof typeof tokens.semantic.elevation;
export type ThemePlatform = 'ios' | 'android';
export type ColorScheme = 'light';

const toTextStyle = (token: TypographyToken, fontSize = token.fontSize): TextStyle => ({
  fontFamily: token.fontFamily,
  fontSize,
  lineHeight: Math.round(fontSize * token.lineHeight),
  letterSpacing: token.letterSpacing,
});

const toShadow = (token: ElevationToken): ViewStyle => ({
  shadowColor: token.color,
  shadowOffset: { width: token.offsetX, height: token.offsetY },
  shadowOpacity: token.opacity,
  shadowRadius: token.blur / 2,
  elevation: token.elevation,
});

const mapValues = <K extends string, V, R>(
  source: Readonly<Record<K, V>>,
  map: (value: V, key: K) => R,
): Record<K, R> =>
  Object.fromEntries(
    (Object.entries(source) as [K, V][]).map(([key, value]) => [key, map(value, key)]),
  ) as Record<K, R>;

export const createTheme = (platform: ThemePlatform, scheme: ColorScheme = 'light') => {
  const platformTokens = tokens.platform[platform];
  const { primitive, semantic, component } = tokens;
  const text = mapValues(semantic.typography, (value, key) =>
    // La lectura en iOS sube a 17 pt (--reading 1.0625rem); Android conserva 16 sp.
    toTextStyle(
      value,
      key === 'body' || key === 'bodyStrong' ? platformTokens.readingSize : value.fontSize,
    ),
  );

  return {
    scheme,
    platform,
    color: semantic.color,
    text,
    space: primitive.space,
    radius: primitive.radius,
    borderWidth: primitive.borderWidth,
    size: primitive.size,
    opacity: primitive.opacity,
    font: primitive.font,
    motion: { duration: primitive.duration, easing: primitive.easing },
    elevation: mapValues(semantic.elevation, toShadow),
    touchMin: platformTokens.touchMin,
    buttonRadius: platformTokens.buttonRadius,
    component: {
      ...component,
      bottomNav: { ...component.bottomNav, bg: component.bottomNav.bg[platform] },
    },
  } as const;
};

export type Theme = ReturnType<typeof createTheme>;

const currentPlatform: ThemePlatform = Platform.OS === 'ios' ? 'ios' : 'android';

export const lightTheme: Theme = createTheme(currentPlatform, 'light');

// Tema oscuro: [NO DEFINIDO EN DS]. Agregar aquí cuando el DS lo publique; solo cambian los semánticos.
export const themes: Readonly<Record<ColorScheme, Theme>> = { light: lightTheme };

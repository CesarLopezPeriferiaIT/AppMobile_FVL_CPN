/**
 * Theme context plus `makeStyles`, the only supported way to build styles from
 * tokens. Styles are memoized per theme so switching schemes re-renders cleanly.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { lightTheme, themes, type ColorScheme, type Theme } from './theme';

const ThemeContext = createContext<Theme>(lightTheme);

export const ThemeProvider = ({
  scheme = 'light',
  children,
}: {
  readonly scheme?: ColorScheme;
  readonly children: ReactNode;
}) => <ThemeContext.Provider value={themes[scheme]}>{children}</ThemeContext.Provider>;

export const useTheme = (): Theme => useContext(ThemeContext);

type NamedStyles = Parameters<typeof StyleSheet.create>[0];

export const makeStyles = <T extends NamedStyles>(factory: (theme: Theme) => T) => {
  const cache = new WeakMap<Theme, Readonly<T>>();
  const build = (theme: Theme): Readonly<T> => {
    const cached = cache.get(theme);
    if (cached) return cached;
    const created = StyleSheet.create(factory(theme));
    cache.set(theme, created);
    return created;
  };
  return (): Readonly<T> => {
    const theme = useTheme();
    return useMemo(() => build(theme), [theme]);
  };
};

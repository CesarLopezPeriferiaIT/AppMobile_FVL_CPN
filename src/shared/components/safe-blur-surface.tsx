/**
 * Translucent surface container that gracefully degrades to a solid background
 * on Android API levels below 31 where native blur effects are unsupported.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement, ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '../../design-system';

type SafeBlurSurfaceProps = {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
};

export const shouldUseSolidSurfaceFallback = (
  os: string = Platform.OS,
  version: string | number = Platform.Version,
): boolean => os === 'android' && Number(version) < 31;

const useStyles = makeStyles((t) => ({
  base: {
    borderRadius: t.component.card.radius,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.color.border.subtle,
  },
  solidFallback: {
    backgroundColor: t.color.bg.surface,
  },
  // [NO DEFINIDO EN DS] superficie translúcida: el DS no tiene alfa de superficie; se usa la sólida.
  translucent: {
    backgroundColor: t.color.bg.surface,
  },
}));

export function SafeBlurSurface({ children, style }: SafeBlurSurfaceProps): ReactElement {
  const styles = useStyles();
  const useSolidFallback = shouldUseSolidSurfaceFallback();
  return (
    <View
      style={[styles.base, useSolidFallback ? styles.solidFallback : styles.translucent, style]}
    >
      {children}
    </View>
  );
}

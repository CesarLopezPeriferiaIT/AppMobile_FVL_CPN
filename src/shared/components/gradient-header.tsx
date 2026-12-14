/**
 * Brand gradient header with rounded bottom corners that starts below the
 * status bar. Each screen adds its own spacing and content.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { LinearGradient } from 'expo-linear-gradient';
import type { ReactElement, ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '../../design-system';

export type GradientHeaderProps = {
  readonly children: ReactNode;
  readonly topSpacing: number;
  readonly style?: StyleProp<ViewStyle>;
};

// [NO DEFINIDO EN DS] degradado: posiciones de color de la cabecera (petróleo → petróleo hover).
const GRADIENT_LOCATIONS = [0, 0.55] as const;

const useStyles = makeStyles((t) => ({
  header: {
    paddingHorizontal: t.space['6'],
    borderBottomLeftRadius: t.radius.xl,
    borderBottomRightRadius: t.radius.xl,
  },
}));

export const GradientHeader = ({
  children,
  topSpacing,
  style,
}: GradientHeaderProps): ReactElement => {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      // [NO DEFINIDO EN DS] degradado
      colors={[theme.color.bg.brand, theme.color.bg.brandHover]}
      locations={GRADIENT_LOCATIONS}
      style={[styles.header, { paddingTop: insets.top + topSpacing }, style]}
    >
      {children}
    </LinearGradient>
  );
};

/**
 * Branded launch screen shown once, on a cold start, while the session status
 * is resolved. It stays at least brand.splashMinDurationMs and then hands over
 * to the single route of the resolved status, with the existing routing rules.
 * Later visits to the entry route redirect right away, as before the launch
 * screen existed.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { Redirect } from 'expo-router';
import type { ReactElement } from 'react';
import { View } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { brand } from '../../../../core/theme';
import { makeStyles, Text, useTheme } from '../../../../design-system';
import { useAuthStore } from '../auth-store';
import {
  AppIcon,
  PartnerLogos,
  PIN_ICON_SIZE,
  ProgramLogo,
  VersionLabel,
} from '../components/auth-branding';
import { hideNativeSplash } from '../native-splash';
import { ROUTE_BY_STATUS } from '../routes';
import { useLaunchScreen } from '../hooks/use-minimum-delay';

export const LaunchScreen = (): ReactElement => {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom + theme.space['6'] },
      ]}
      onLayout={hideNativeSplash}
      accessibilityLabel={`${brand.title}, cargando`}
    >
      <PartnerLogos />
      <ProgramLogo />
      <VersionLabel />
      {/* Título 36/44 bold del Figma ajustado a la variante display (31/1.2). */}
      <Text variant="display" tone="brand" align="center" accessibilityRole="header">
        {brand.title}
      </Text>
      <AppIcon size={PIN_ICON_SIZE} />
    </View>
  );
};

export const LaunchGate = (): ReactElement => {
  const status = useAuthStore((state) => state.status);
  const route = ROUTE_BY_STATUS[status];
  const isLaunching = useLaunchScreen(route !== null, brand.splashMinDurationMs);
  const styles = useStyles();

  if (isLaunching) {
    return <LaunchScreen />;
  }
  // Después del arranque, un estado sin ruta vuelve a la espera que había antes de la pantalla inicial.
  return route ? (
    <Redirect href={route} />
  ) : (
    <View style={styles.loading}>
      {/* El DS no tiene indicador de carga propio; se conserva el de Paper, que toma el color del tema de Paper derivado del DS. */}
      <ActivityIndicator accessibilityLabel="Cargando sesión" />
    </View>
  );
};

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: t.space['6'],
    backgroundColor: t.color.bg.canvas,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

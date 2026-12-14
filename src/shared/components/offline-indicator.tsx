/**
 * Small badge at the top of the screen shown while the device has no
 * connection; it disappears as soon as the connection comes back.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Text, makeStyles, useTheme } from '../../design-system';
import { useIsOffline } from '../hooks/use-is-offline';

export const OFFLINE_LABEL = 'Sin conexión a internet';

const useStyles = makeStyles((t) => ({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 10,
    // Capa superpuesta: sobre todo el contenido, como el modal del DS.
    elevation: t.elevation.modal.elevation,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['2'],
    paddingHorizontal: t.space['3'],
    paddingVertical: t.space['1'],
    borderRadius: t.radius.full,
    backgroundColor: t.component.toast.bg,
  },
  text: {
    color: t.component.toast.fg,
  },
}));

export const OfflineIndicator = (): ReactElement | null => {
  const theme = useTheme();
  const styles = useStyles();
  const isOffline = useIsOffline();
  const insets = useSafeAreaInsets();
  if (!isOffline) {
    return null;
  }
  // Arriba y sin capturar toques: nunca tapa ni bloquea los botones de la parte inferior.
  return (
    <View style={[styles.container, { top: insets.top + theme.space['1'] }]}>
      <View
        style={styles.badge}
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={OFFLINE_LABEL}
      >
        <Icon name="wifi-off" size="sm" color={theme.component.toast.fg} />
        <Text variant="label" style={styles.text}>
          Sin conexión
        </Text>
      </View>
    </View>
  );
};

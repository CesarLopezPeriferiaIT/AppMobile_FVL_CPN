/**
 * Guide and information tabs. Their content is not defined yet, so both say
 * "Próximamente"; the information tab holds the logout for now.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement, ReactNode } from 'react';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text, makeStyles, useTheme } from '../../../design-system';
import { Notice } from '../../../shared/components/notice';
import { useLogout } from '../../authentication';
import { UPCOMING_MESSAGE } from './home-screen';

// Cerrar sesión borra la base local: lo que no llegó al servidor se pierde.
const confirmPendingSync = (pendingItems: number): Promise<boolean> =>
  new Promise((resolve) =>
    Alert.alert(
      'Hay cambios sin sincronizar',
      `Tienes ${pendingItems} cambios que aún no llegan al servidor. Si cierras sesión se perderán.`,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Cerrar sesión', style: 'destructive', onPress: () => resolve(true) },
      ],
    ),
  );

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.canvas,
    paddingHorizontal: t.space['6'],
    paddingBottom: t.space['6'],
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.space['2'],
  },
  actions: {
    gap: t.space['3'],
  },
}));

const UpcomingScreen = ({
  title,
  children,
}: {
  readonly title: string;
  readonly children?: ReactNode;
}): ReactElement => {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: insets.top + theme.space['6'] }]}>
      <View style={styles.body}>
        <Text variant="title" tone="brand" align="center" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="body" tone="secondary" align="center">
          {UPCOMING_MESSAGE}
        </Text>
      </View>
      {children}
    </View>
  );
};

export const GuideScreen = (): ReactElement => <UpcomingScreen title="Guía" />;

export const InformationScreen = (): ReactElement => {
  const styles = useStyles();
  const { logout, errorMessage, isSigningOut } = useLogout(confirmPendingSync);

  return (
    <UpcomingScreen title="Información">
      {/* Provisional: el diseño no ubica "Cerrar sesión"; vive aquí hasta que se defina. */}
      <View style={styles.actions}>
        {errorMessage ? <Notice message={errorMessage} inline /> : null}
        <Button
          label="Cerrar sesión"
          variant="secondary"
          fullWidth
          onPress={() => void logout()}
          loading={isSigningOut}
          disabled={isSigningOut}
        />
      </View>
    </UpcomingScreen>
  );
};

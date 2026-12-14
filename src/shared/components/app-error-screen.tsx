/**
 * Friendly screen shown when an unexpected error breaks the interface. It
 * never shows technical details and offers to restart the app.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { reloadAppAsync } from 'expo';
import { useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Icon, Text, makeStyles } from '../../design-system';

export type AppErrorScreenProps = {
  // Plan B si el sistema no permite recargar: volver a montar la pantalla que falló.
  readonly onRetry: () => void;
  readonly reload?: () => Promise<void>;
};

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    justifyContent: 'space-between',
    padding: t.space['6'],
    backgroundColor: t.color.bg.subtle,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.space['4'],
  },
}));

export const AppErrorScreen = ({
  onRetry,
  reload = () => reloadAppAsync(),
}: AppErrorScreenProps): ReactElement => {
  const styles = useStyles();
  const [isRestarting, setIsRestarting] = useState(false);

  const restart = (): void => {
    setIsRestarting(true);
    reload().catch(() => {
      setIsRestarting(false);
      onRetry();
    });
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.body}>
        <Icon name="alert-circle-outline" size="xl" tone="brand" />
        <Text variant="title" align="center" accessibilityRole="header">
          Algo salió mal
        </Text>
        <Text variant="body" tone="secondary" align="center">
          La app tuvo un problema inesperado. Reiníciala para seguir usándola.
        </Text>
      </View>
      <Button
        label="Reiniciar la app"
        variant="primary"
        fullWidth
        onPress={restart}
        loading={isRestarting}
        disabled={isRestarting}
      />
    </SafeAreaView>
  );
};

/**
 * Controlled screen shown when the app configuration is invalid. It names the
 * variable to fix and never shows its value.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { Stack } from 'expo-router';
import type { ReactElement } from 'react';
import { View } from 'react-native';

import { errorMessage } from '../../../../core/errors/error-catalog';
import { makeStyles, Text, useTheme } from '../../../../design-system';
import { GradientHeader } from '../../../../shared/components/gradient-header';
import { Notice } from '../../../../shared/components/notice';
import { useAuthStore } from '../auth-store';

export const ConfigurationErrorScreen = (): ReactElement => {
  const variable = useAuthStore((state) => state.misconfiguredVariable);
  const theme = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ statusBarStyle: 'light' }} />
      <GradientHeader topSpacing={theme.space['8']} style={styles.header}>
        <Text variant="title" tone="onBrand" accessibilityRole="header">
          Configuración inválida
        </Text>
      </GradientHeader>
      <View style={styles.body}>
        <Notice message={errorMessage('N-16')} />
        {variable ? (
          <Text variant="body">
            Revise la variable{' '}
            {/* [NO DEFINIDO EN DS] No hay fuente monoespaciada; se usa bodyStrong. */}
            <Text variant="bodyStrong">{variable}</Text> en el archivo .env y reinicie Metro con npx
            expo start -c.
          </Text>
        ) : null}
      </View>
    </View>
  );
};

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.subtle,
  },
  header: {
    paddingBottom: t.space['8'],
    gap: t.space['2'],
  },
  body: {
    padding: t.space['6'],
    gap: t.space['4'],
  },
}));

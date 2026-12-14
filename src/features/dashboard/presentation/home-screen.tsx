/**
 * Home tab of the main menu: emergency mode entry, new patient registration,
 * offline patient search, and session/outbox status notices. Built with the
 * design system components and theme tokens.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.2.0
 */

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { brand } from '../../../core/theme';
import { Button, Icon, Text, makeStyles, useTheme } from '../../../design-system';
import { ReauthBanner } from '../../authentication';
import { OutboxStatusPanel } from '../../offline';

export const UPCOMING_MESSAGE = 'Próximamente';

// Degradados diagonales del botón de emergencia.
const GRADIENT_START = { x: 0.2, y: 0 } as const;
const GRADIENT_END = { x: 0.8, y: 1 } as const;

const useStyles = makeStyles((t) => {
  // [NO DEFINIDO EN DS] diámetro del botón de emergencia (172): sin token de tamaño; 4 × space 10 + space 3.
  const emergencySize = t.space['10'] * 4 + t.space['3'];
  return {
    root: {
      flex: 1,
      backgroundColor: t.color.bg.canvas,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: t.space['6'],
      paddingBottom: t.space['4'],
      gap: t.space['4'],
    },
    emergency: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space['2'],
      paddingVertical: t.space['6'],
    },
    hint: {
      marginBottom: t.space['4'],
    },
    emergencyPressable: {
      borderRadius: t.radius.full,
    },
    emergencyPressed: {
      opacity: t.opacity.decorative,
    },
    emergencyRing: {
      width: emergencySize,
      height: emergencySize,
      borderRadius: t.radius.full,
      padding: t.space['2'],
      ...t.elevation.toast,
    },
    emergencyCore: {
      flex: 1,
      borderRadius: t.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    banners: {
      gap: t.space['3'],
    },
  };
});

const EmergencyButton = ({ onPress }: { readonly onPress: () => void }): ReactElement => {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Botón de emergencia"
      accessibilityHint="Solicita ayuda de emergencia"
      style={({ pressed }) => [styles.emergencyPressable, pressed && styles.emergencyPressed]}
    >
      <LinearGradient
        // [NO DEFINIDO EN DS] degradado
        colors={[theme.color.border.subtle, theme.color.border.default]}
        start={GRADIENT_START}
        end={GRADIENT_END}
        style={styles.emergencyRing}
      >
        <LinearGradient
          // [NO DEFINIDO EN DS] degradado
          colors={[theme.color.status.critical.fg, theme.color.bg.criticalStrong]}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={styles.emergencyCore}
        >
          <Icon name="plus-outline" size="xl" tone="onCritical" />
        </LinearGradient>
      </LinearGradient>
    </Pressable>
  );
};

export const HomeScreen = (): ReactElement => {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const openEmergency = useCallback((): void => {
    router.push('/emergency');
  }, []);
  const openRegisterPatient = useCallback((): void => {
    router.push('/patients/register');
  }, []);
  const openSearchPatient = useCallback((): void => {
    router.push('/patients/search');
  }, []);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + theme.space['6'] },
        ]}
        bounces={false}
      >
        <Text variant="display" tone="brand" align="center" accessibilityRole="header">
          {brand.title}
        </Text>

        <View style={styles.emergency}>
          <Text variant="titleMd" align="center">
            ¿Necesita ayuda de emergencia?
          </Text>
          <Text variant="body" tone="secondary" align="center" style={styles.hint}>
            Solo oprime el botón rojo
          </Text>
          <EmergencyButton onPress={openEmergency} />
        </View>

        <View style={styles.banners}>
          <ReauthBanner />
          <OutboxStatusPanel />
        </View>

        <Button
          label="Nuevo paciente"
          variant="primary"
          icon="plus-circle-outline"
          fullWidth
          onPress={openRegisterPatient}
        />

        <Button
          label="Buscar gestante"
          variant="secondary"
          icon="account-search-outline"
          fullWidth
          onPress={openSearchPatient}
        />
      </ScrollView>
    </View>
  );
};

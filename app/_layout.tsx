/**
 * Root layout: restores the session, guards each route by session status and catches
 * unexpected render errors with a friendly screen.
 *
 * @author Juan David Romero
 * @version 1.0.0
 */

import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { useEffect, type ReactElement } from 'react';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { paperTheme, useAppFonts } from '../src/core/theme';
import { ThemeProvider } from '../src/design-system';
import { AppErrorScreen } from '../src/shared/components/app-error-screen';
import { OfflineIndicator } from '../src/shared/components/offline-indicator';
import { PersistentMainMenu } from '../src/features/dashboard';
import { useCpnPostLoginBootstrap } from '../src/features/authentication/presentation/hooks/use-cpn-post-login-bootstrap';
import {
  hideNativeSplash,
  isRouteAllowed,
  keepNativeSplash,
  useAuthBootstrap,
  useAuthStore,
  useBackgroundLock,
  useSessionSync,
} from '../src/features/authentication';
import { VoiceGuidanceProvider } from '../src/features/voice-guidance';

keepNativeSplash();

// Expo Router lo monta en lugar del layout cuando algo falla al renderizar: los proveedores se repiten aquí.
export function ErrorBoundary({ retry }: ErrorBoundaryProps): ReactElement {
  useEffect(hideNativeSplash, []);
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <PaperProvider theme={paperTheme}>
          <AppErrorScreen onRetry={() => retry().catch(() => undefined)} />
        </PaperProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default function RootLayout(): ReactElement {
  useAppFonts();
  useAuthBootstrap();
  useBackgroundLock();
  useSessionSync();
  useCpnPostLoginBootstrap();
  const status = useAuthStore((state) => state.status);

  // Respaldo: si la primera ruta no es la pantalla inicial (por ejemplo, un deep link), el splash nativo
  // se oculta igual en cuanto se conoce el estado.
  useEffect(() => {
    if (status !== 'checking') {
      hideNativeSplash();
    }
  }, [status]);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <PaperProvider theme={paperTheme}>
          <VoiceGuidanceProvider>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="emergency" />
              {/* Catálogo del sistema de diseño: la ruta redirige fuera de desarrollo. */}
              <Stack.Screen name="design-system" />
              <Stack.Protected guard={isRouteAllowed(status, '/dashboard')}>
                <Stack.Screen name="dashboard" />
                <Stack.Screen name="terms" />
                <Stack.Screen name="patients" />
                <Stack.Screen name="visit" />
                <Stack.Screen name="outcomes" />
                <Stack.Screen name="audit" />
              </Stack.Protected>
              <Stack.Protected guard={isRouteAllowed(status, '/email-sign-in')}>
                <Stack.Screen name="email-sign-in" />
              </Stack.Protected>
              <Stack.Protected guard={isRouteAllowed(status, '/register')}>
                <Stack.Screen name="register" />
              </Stack.Protected>
              <Stack.Protected guard={isRouteAllowed(status, '/email-code')}>
                <Stack.Screen name="email-code" />
              </Stack.Protected>
              <Stack.Protected guard={isRouteAllowed(status, '/pin-setup')}>
                <Stack.Screen name="pin-setup" />
              </Stack.Protected>
              <Stack.Protected guard={isRouteAllowed(status, '/pin')}>
                <Stack.Screen name="pin" />
              </Stack.Protected>
              <Stack.Protected guard={isRouteAllowed(status, '/misconfigured')}>
                <Stack.Screen name="misconfigured" />
              </Stack.Protected>
            </Stack>
            {/* Menú principal siempre visible en las pantallas con sesión fuera de las pestañas. */}
            {status === 'authenticated' ? <PersistentMainMenu /> : null}
            <OfflineIndicator />
          </VoiceGuidanceProvider>
        </PaperProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * Versioned Terms & Conditions screen (Ley 1581/2012) storing acceptance
 * atomically in SQLCipher and queuing synchronization.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, ErrorText, makeStyles, Text, useTheme } from '../../src/design-system';
import { useAuthStore } from '../../src/features/authentication';
import { createTermsService } from '../../src/features/authentication/application/terms-service';
import { createSqliteTermsStore } from '../../src/features/authentication/infrastructure/sqlite-terms-store';
import { getOfflineServices } from '../../src/features/offline/infrastructure/offline-services';

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.subtle,
  },
  content: {
    padding: t.space['4'],
    gap: t.space['3'],
  },
  cardContent: {
    gap: t.space['2'],
  },
}));

export default function TermsScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const user = useAuthStore((state) => state.user);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleAccept = useCallback(async (): Promise<void> => {
    if (!user) {
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const db = await getOfflineServices().getDatabase();
      const store = createSqliteTermsStore(db);
      const service = createTermsService({
        store,
        nowIso: () => new Date().toISOString(),
        generateId: randomUUID,
      });
      await service.acceptActiveTerms(user.id);
      router.replace('/dashboard');
    } catch {
      setErrorMessage('No fue posible registrar la aceptacion. Intente de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }, [user]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + theme.space['3'] }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMd">Terminos y Condiciones de Uso</Text>
        <Text variant="small" tone="secondary">
          Version 1.0.0 — Ley 1581 de 2012 (Habeas Data)
        </Text>

        <Card>
          <View style={styles.cardContent}>
            <Text variant="small">
              1. Tratamiento de datos clinicos seudonimizados: esta aplicacion opera sin almacenar
              nombres, telefonos ni documentos de identidad en el dispositivo ni en la base clinica.
            </Text>
            <Text variant="small">
              2. Finalidad asistencial: la informacion registrada apoya la valoracion prenatal bajo
              protocolos institucionales de Hospital Padrino (Fundacion Valle del Lili) y no
              sustituye el criterio medico.
            </Text>
            <Text variant="small">
              3. Confidencialidad y auditoria: los eventos clinicos y accesos a modulos sensibles
              quedan registrados de forma inmutable para trazabilidad institucional.
            </Text>
          </View>
        </Card>

        {errorMessage ? <ErrorText message={errorMessage} /> : null}

        <Button
          variant="primary"
          fullWidth
          label="Aceptar y continuar"
          loading={submitting}
          disabled={submitting || !user}
          onPress={() => {
            void handleAccept();
          }}
          accessibilityRole="button"
          accessibilityLabel="Aceptar terminos y continuar"
        />
      </ScrollView>
    </View>
  );
}

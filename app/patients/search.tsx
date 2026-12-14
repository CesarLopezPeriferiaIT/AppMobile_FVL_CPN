/**
 * Offline-first patient search screen querying local SQLCipher by short code
 * (CPN-XXXXXX), birth date, or DANE municipality code.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  EmptyState,
  makeStyles,
  SearchField,
  Stack,
  Text,
  useTheme,
} from '../../src/design-system';
import type { PatientSummary } from '../../src/features/patients';
import { getPatientService } from '../../src/features/patients/infrastructure/patient-services';
import {
  VoiceGuidanceDock,
  VoiceGuidanceScrollView,
  VoiceGuidedForm,
} from '../../src/features/voice-guidance';

const DEFAULT_ROLE_CODE = 1;

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.subtle,
  },
  header: {
    paddingHorizontal: t.space['4'],
    gap: t.space['2'],
  },
  list: {
    padding: t.space['4'],
    gap: t.space['2'],
  },
  actionButton: {
    marginTop: t.space['2'],
  },
}));

const FORM_TITLE = 'Buscar gestante';
const NO_RESULTS = 'No se encontraron gestantes en el dispositivo para esta consulta.';

export default function PatientSearchScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<readonly PatientSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(async (text: string): Promise<void> => {
    setLoading(true);
    try {
      const service = await getPatientService();
      const items = await service.searchLocalPatients(text, DEFAULT_ROLE_CODE);
      setResults(items);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runSearch('');
  }, [runSearch]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + theme.space['3'] }]}>
      <VoiceGuidanceDock>
        <View style={styles.header}>
          <Text variant="titleMd">{FORM_TITLE}</Text>
          <VoiceGuidedForm
            formId="patient-search"
            title={FORM_TITLE}
            liveMessage={query.trim() && results.length === 0 && !loading ? NO_RESULTS : null}
          >
            <SearchField
              label="Buscar gestante"
              placeholder="Codigo CPN-XXXXXX, fecha o DANE"
              value={query}
              onChangeText={(value) => {
                setQuery(value);
                void runSearch(value);
              }}
              accessibilityLabel="Buscar gestante"
            />
            {loading ? <ActivityIndicator color={theme.color.bg.brand} /> : null}
          </VoiceGuidedForm>
        </View>

        <VoiceGuidanceScrollView contentContainerStyle={styles.list}>
          {results.length === 0 ? (
            <EmptyState icon="search" title={NO_RESULTS} />
          ) : (
            results.map((item) => (
              <Card
                key={item.patient.id}
                onPress={() => router.push(`/patients/${item.patient.id}/history`)}
              >
                <Stack gap="1">
                  <Text variant="bodyStrong" tone="brand">
                    {item.patient.codigoCorto}
                  </Text>
                  <Text variant="small" tone="secondary">
                    Nacimiento: {item.patient.nacimientoFecha} · Municipio DANE:{' '}
                    {item.patient.municipioCodigo ?? '-'} · Controles: {item.visitsCount}
                  </Text>
                </Stack>
              </Card>
            ))
          )}

          <Button
            variant="primary"
            fullWidth
            label="Registrar nueva gestante"
            onPress={() => router.push('/patients/register')}
            style={styles.actionButton}
          />

          <Button variant="ghost" fullWidth label="Volver" onPress={() => router.back()} />
        </VoiceGuidanceScrollView>
      </VoiceGuidanceDock>
    </View>
  );
}

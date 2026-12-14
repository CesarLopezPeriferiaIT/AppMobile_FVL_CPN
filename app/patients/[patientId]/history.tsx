/**
 * Longitudinal patient history screen showing chronological prenatal visits,
 * RBAC-masked sensitive events (HIV/IVE), and navigation to next actions.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  makeStyles,
  SectionHeader,
  Stack,
  Text,
  useTheme,
} from '../../../src/design-system';
import { useAuthStore } from '../../../src/features/authentication';
import {
  computeMaternalAgeYears,
  type LongitudinalHistoryView,
} from '../../../src/features/patients';
import { getVisitOrchestrationService } from '../../../src/features/clinical-visit';
import { getPatientService } from '../../../src/features/patients/infrastructure/patient-services';
import { ClinicalBadge } from '../../../src/shared/components/clinical-badge';

const DEFAULT_ROLE_CODE = 1;

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.subtle,
  },
  content: {
    padding: t.space['4'],
    gap: t.space['3'],
  },
  sectionTitle: {
    marginTop: t.space['1'],
  },
  visitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
}));

export default function PatientHistoryScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const user = useAuthStore((state) => state.user);

  const [history, setHistory] = useState<LongitudinalHistoryView | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      if (!patientId || !user) {
        setLoading(false);
        return;
      }
      try {
        const service = await getPatientService();
        const result = await service.getLongitudinalHistory({
          patientId,
          userId: user.id,
          roleCode: DEFAULT_ROLE_CODE,
          emergencyMode: false,
        });
        if (active) {
          setHistory(result);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [patientId, user]);

  const ageYears = history
    ? computeMaternalAgeYears(
        history.summary.patient.nacimientoFecha,
        new Date().toISOString().slice(0, 10),
      )
    : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + theme.space['3'] }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <Text variant="small" tone="secondary">
            Cargando historial clinico...
          </Text>
        ) : !history ? (
          <Text variant="small" tone="secondary">
            No se encontro la gestante solicitada.
          </Text>
        ) : (
          <>
            <Text variant="titleMd" tone="brand">
              {history.summary.patient.codigoCorto}
            </Text>
            <Text variant="small" tone="secondary">
              Nacimiento: {history.summary.patient.nacimientoFecha} · Edad: {ageYears ?? '-'} años ·
              DANE: {history.summary.patient.municipioCodigo ?? '-'}
            </Text>

            {history.maskedSensitiveCount > 0 ? (
              <ClinicalBadge
                tone="warning"
                label={`${history.maskedSensitiveCount} registro(s) sensible(s) protegidos por RBAC`}
              />
            ) : null}

            <Button
              variant="primary"
              fullWidth
              label="Iniciar / Reanudar control prenatal"
              disabled={!history.summary.activeEpisodeId || !user}
              onPress={() => {
                const episodeId = history.summary.activeEpisodeId;
                if (!episodeId || !user) {
                  return;
                }
                void getVisitOrchestrationService()
                  .then((svc) =>
                    svc.startOrResumeVisit({
                      episodeId,
                      userId: user.id,
                      roleCode: DEFAULT_ROLE_CODE,
                    }),
                  )
                  .then((res) => {
                    if (res.ok) {
                      router.push(`/visit/${res.visit.id}/screen/${res.visit.pasoActual}`);
                    }
                  });
              }}
              accessibilityRole="button"
              accessibilityLabel="Iniciar o reanudar control prenatal"
            />

            <Button
              variant="secondary"
              fullWidth
              label="Registrar desenlace obstetrico"
              disabled={!history.summary.activeEpisodeId}
              onPress={() => {
                if (history.summary.activeEpisodeId) {
                  router.push(`/outcomes/${history.summary.activeEpisodeId}`);
                }
              }}
            />

            <Button
              variant="ghost"
              fullWidth
              label="Ver auditoria y SIVIGILA"
              onPress={() => router.push('/audit')}
            />

            <View style={styles.sectionTitle}>
              <SectionHeader title="Controles prenatales seriados" />
            </View>
            {history.timeline.length === 0 ? (
              <Card>
                <Text variant="small" tone="secondary">
                  Aun no se han registrado controles para esta gestante.
                </Text>
              </Card>
            ) : (
              history.timeline.map((visit) => (
                <Card key={visit.visitId}>
                  <Stack gap="1">
                    <View style={styles.visitHeader}>
                      <Text variant="bodyStrong">{visit.startedAt.slice(0, 10)}</Text>
                      <ClinicalBadge
                        tone={visit.finishedAt ? 'success' : 'warning'}
                        label={visit.finishedAt ? 'FINALIZADO' : `EN CURSO (${visit.currentStep})`}
                      />
                    </View>
                    {visit.events.map((ev) => (
                      <Text key={ev.eventId} variant="small" tone="secondary">
                        {ev.screenId}: {ev.summary}
                      </Text>
                    ))}
                  </Stack>
                </Card>
              ))
            )}
          </>
        )}

        <Button variant="secondary" fullWidth label="Volver" onPress={() => router.back()} />
      </ScrollView>
    </View>
  );
}

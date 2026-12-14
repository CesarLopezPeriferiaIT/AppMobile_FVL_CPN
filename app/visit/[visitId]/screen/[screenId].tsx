/**
 * Motor-driven dynamic clinical screen route (`app/visit/[visitId]/screen/[screenId]`)
 * rendering the persistent P-00 header, conditional fields from reglas_cpn.json,
 * non-blocking range confirmation modal, activated alerts/conducts, and backward
 * navigation ("Anterior" and the system back gesture) with cascading re-evaluation.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  makeStyles,
  Modal,
  Notice,
  ScreenIntro,
  Stack,
  Text,
} from '../../../../src/design-system';
import { useAuthStore } from '../../../../src/features/authentication';
import {
  getScreenFields,
  getScreenSchema,
  getVisitOrchestrationService,
  hasUnsavedChanges,
  isScreenCompleted,
  resolvePreviousScreen,
  type LoadedVisitScreen,
} from '../../../../src/features/clinical-visit';
import { ClinicalHeaderP00 } from '../../../../src/features/clinical-visit/presentation/components/clinical-header-p00';
import { DynamicFieldInput } from '../../../../src/features/clinical-visit/presentation/components/dynamic-field-input';
import { ScreenClinicalAddons } from '../../../../src/features/clinical-visit/presentation/components/screen-clinical-addons';
import type {
  AdvertenciaRango,
  DatosClinicos,
  ErrorValidacion,
  ResultadoEvaluacion,
  ValorClinico,
} from '../../../../src/features/rules-engine/domain/engine/tipos';
import {
  VoiceGuidanceDock,
  VoiceGuidanceScrollView,
  VoiceGuidedForm,
} from '../../../../src/features/voice-guidance';
import { ClinicalBadge } from '../../../../src/shared/components/clinical-badge';

const DEFAULT_ROLE_CODE = 1;
const RANGE_CONFIRMATION_TITLE = 'Confirmar valores fuera de rango';

/** Where a backward navigation request leads: the previous step or out of the visit. */
type LeaveTarget =
  { readonly kind: 'previous'; readonly screenId: string } | { readonly kind: 'exit' };

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.subtle,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: t.space['4'],
    gap: t.space['3'],
  },
  content: {
    padding: t.space['4'],
    gap: t.space['3'],
  },
}));

export default function ClinicalVisitScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { visitId, screenId, reevaluados } = useLocalSearchParams<{
    visitId: string;
    screenId: string;
    reevaluados?: string;
  }>();
  const normalizedScreenId = screenId === 'P23' ? 'P24' : (screenId ?? 'P01');
  const user = useAuthStore((state) => state.user);

  const [loaded, setLoaded] = useState<LoadedVisitScreen | null>(null);
  const [formValues, setFormValues] = useState<Record<string, ValorClinico>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pendingWarnings, setPendingWarnings] = useState<readonly AdvertenciaRango[]>([]);
  const [lastResult, setLastResult] = useState<ResultadoEvaluacion | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<LeaveTarget | null>(null);
  // Pasa a true justo antes de una navegación propia (paso siguiente, anterior o salida).
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      if (!visitId) {
        setLoading(false);
        return;
      }
      try {
        const service = await getVisitOrchestrationService();
        const data = await service.loadVisitScreen({
          visitId,
          screenId: normalizedScreenId,
          roleCode: DEFAULT_ROLE_CODE,
        });
        if (active && data) {
          setLoaded(data);
          setFormValues({ ...data.visit.sesion.datos });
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
  }, [visitId, normalizedScreenId]);

  const screenSchema = useMemo(
    () => (loaded ? getScreenSchema(normalizedScreenId, loaded.reglas) : null),
    [loaded, normalizedScreenId],
  );

  const visibleFields = useMemo(() => {
    if (!loaded) {
      return [];
    }
    return getScreenFields(
      normalizedScreenId,
      loaded.reglas,
      formValues as DatosClinicos,
      loaded.derivadas,
    ).filter((field) => field.visible);
  }, [loaded, normalizedScreenId, formValues]);

  // Número de paso según el recorrido real (el flujo se ramifica: no hay total fijo).
  const stepNumber = loaded
    ? isScreenCompleted(loaded.visit.sesion.historial, normalizedScreenId)
      ? loaded.visit.sesion.historial.findIndex((s) => s.pantalla === normalizedScreenId) + 1
      : loaded.visit.sesion.historial.length + 1
    : 1;
  const submitErrors = useMemo(() => Object.values(fieldErrors), [fieldErrors]);

  const previousScreenId = loaded
    ? resolvePreviousScreen(loaded.visit.sesion.historial, normalizedScreenId)
    : null;
  const isDirty =
    loaded !== null &&
    hasUnsavedChanges(
      visibleFields.map((field) => field.key),
      formValues as DatosClinicos,
      loaded.visit.sesion.datos,
    );

  // El hook de prevención se declara después de los manejadores; su función para
  // liberar la salida se guarda en un ref para que leave() la use sin dependencia circular.
  const disablePreventionRef = useRef<() => void>(() => undefined);

  const leave = (target: LeaveTarget): void => {
    setPendingLeave(null);
    setLeaving(true);
    disablePreventionRef.current();
    if (target.kind === 'previous') {
      router.replace(`/visit/${visitId}/screen/${target.screenId}`);
    } else {
      router.back();
    }
  };

  const requestLeave = (target: LeaveTarget): void => {
    if (isDirty) {
      setPendingLeave(target);
      return;
    }
    leave(target);
  };

  // Intercepta el botón atrás de Android, el gesto de iOS y router.back(): dentro de la
  // visita, retroceder lleva al paso anterior en lugar de salir del formulario.
  const disablePrevention = usePreventRemove(loaded !== null && !leaving, () => {
    requestLeave(
      previousScreenId ? { kind: 'previous', screenId: previousScreenId } : { kind: 'exit' },
    );
  });

  useEffect(() => {
    disablePreventionRef.current = disablePrevention;
  }, [disablePrevention]);

  const submitStep = useCallback(
    async (confirmedKeys: readonly string[]): Promise<void> => {
      if (!visitId || !user) {
        return;
      }
      setSubmitting(true);
      setFieldErrors({});
      try {
        const service = await getVisitOrchestrationService();
        const response = await service.evaluateAndAdvanceStep({
          visitId,
          screenId: normalizedScreenId,
          stepData: formValues as DatosClinicos,
          confirmedOutOfRangeKeys: confirmedKeys,
          userId: user.id,
          roleCode: DEFAULT_ROLE_CODE,
        });

        if (!response.ok) {
          if (response.code === 'VALIDATION_ERROR' && response.errors) {
            const errorMap: Record<string, string> = {};
            response.errors.forEach((err: ErrorValidacion) => {
              errorMap[err.variable] = err.mensaje;
            });
            setFieldErrors(errorMap);
            return;
          }
          if (response.code === 'OUT_OF_RANGE_CONFIRMATION_REQUIRED' && response.warnings) {
            setPendingWarnings(response.warnings);
            return;
          }
          return;
        }

        setPendingWarnings([]);
        setLastResult(response.resultado);
        if (response.nextScreenId.startsWith('P')) {
          setLeaving(true);
          disablePrevention();
          const corrected = response.reevaluatedScreens.length;
          router.replace(
            corrected > 0
              ? `/visit/${visitId}/screen/${response.nextScreenId}?reevaluados=${corrected}`
              : `/visit/${visitId}/screen/${response.nextScreenId}`,
          );
        }
      } finally {
        setSubmitting(false);
      }
    },
    [visitId, user, normalizedScreenId, formValues, disablePrevention],
  );

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text>Cargando pantalla clinica...</Text>
      </View>
    );
  }

  if (!loaded || !screenSchema) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text>No fue posible cargar la visita clinica solicitada.</Text>
        <Button variant="secondary" label="Volver" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ClinicalHeaderP00 summary={loaded.header} screenId={normalizedScreenId} />

      <VoiceGuidanceDock>
        <VoiceGuidanceScrollView contentContainerStyle={styles.content}>
          <ScreenIntro title={screenSchema.nombre} description={screenSchema.descripcion} />
          {/* Datos clínicos: la guía lee paso, preguntas y errores, nunca las opciones elegidas. */}
          <VoiceGuidedForm
            key={normalizedScreenId}
            formId="clinical-visit"
            title={screenSchema.nombre}
            instruction={screenSchema.descripcion}
            step={{ number: stepNumber }}
            submitErrors={submitErrors}
            liveMessage={pendingWarnings.length > 0 ? RANGE_CONFIRMATION_TITLE : null}
            sensitive
          >
            {reevaluados ? (
              <Notice
                tone="info"
                title="Paso corregido"
                message={`Se reevaluaron ${reevaluados} pasos con los datos corregidos. Revise las alertas antes de continuar.`}
              />
            ) : null}

            {!loaded.canEditScreen ? (
              <ClinicalBadge
                tone="warning"
                label="Acceso restringido por rol institucional para este modulo"
              />
            ) : null}

            <ScreenClinicalAddons
              screenId={normalizedScreenId}
              derivadas={loaded.derivadas}
              datos={formValues as DatosClinicos}
              reglas={loaded.reglas}
            />

            {visibleFields.map((descriptor) => (
              <DynamicFieldInput
                key={descriptor.key}
                descriptor={descriptor}
                value={formValues[descriptor.key]}
                errorText={fieldErrors[descriptor.key]}
                disabled={!loaded.canEditScreen}
                onChange={(nextValue) => {
                  setFormValues((prev) => ({ ...prev, [descriptor.key]: nextValue }));
                }}
              />
            ))}

            {lastResult && (lastResult.alertas.length > 0 || lastResult.conductas.length > 0) ? (
              <Card>
                <Stack gap="1">
                  {lastResult.alertas.map((alerta) => (
                    <ClinicalBadge
                      key={`${alerta.reglaId}-${alerta.codigo}`}
                      tone={alerta.severidad === 'critica' ? 'critical' : 'warning'}
                      label={alerta.texto}
                    />
                  ))}
                  {lastResult.conductas.map((conducta, index) => (
                    <Text key={`${conducta.reglaId}-${index}`} variant="small">
                      • {conducta.texto}
                    </Text>
                  ))}
                </Stack>
              </Card>
            ) : null}

            <Button
              variant="primary"
              fullWidth
              label="Evaluar y continuar"
              loading={submitting}
              disabled={submitting || !loaded.canEditScreen}
              onPress={() => {
                void submitStep([]);
              }}
              accessibilityRole="button"
              accessibilityLabel="Evaluar y continuar"
            />

            {previousScreenId ? (
              <Button
                variant="secondary"
                fullWidth
                icon="backAndroid"
                label="Anterior"
                disabled={submitting}
                onPress={() => requestLeave({ kind: 'previous', screenId: previousScreenId })}
                accessibilityHint="Vuelve al paso anterior de la visita"
              />
            ) : null}

            <Button
              variant="ghost"
              fullWidth
              label="Salir de la visita"
              disabled={submitting}
              onPress={() => requestLeave({ kind: 'exit' })}
            />
          </VoiceGuidedForm>
        </VoiceGuidanceScrollView>
      </VoiceGuidanceDock>

      <Modal
        visible={pendingLeave !== null}
        onDismiss={() => setPendingLeave(null)}
        title="Hay cambios sin guardar"
        actions={
          <>
            <Button
              variant="danger"
              fullWidth
              label="Descartar cambios"
              onPress={() => {
                if (pendingLeave) {
                  leave(pendingLeave);
                }
              }}
            />
            <Button
              variant="secondary"
              fullWidth
              label="Seguir editando"
              onPress={() => setPendingLeave(null)}
            />
          </>
        }
      >
        <Text>
          Los datos de este paso no se han evaluado. Si sale ahora, se perderán los cambios.
        </Text>
      </Modal>

      <Modal
        visible={pendingWarnings.length > 0}
        onDismiss={() => setPendingWarnings([])}
        title={RANGE_CONFIRMATION_TITLE}
        actions={
          <>
            <Button
              variant="primary"
              fullWidth
              label="Confirmar y continuar"
              onPress={() => {
                const confirmed = pendingWarnings.map((w) => w.variable);
                setPendingWarnings([]);
                void submitStep(confirmed);
              }}
            />
            <Button
              variant="secondary"
              fullWidth
              label="Corregir"
              onPress={() => setPendingWarnings([])}
            />
          </>
        }
      >
        <Stack gap="1">
          {pendingWarnings.map((warning) => (
            <Text key={warning.variable}>• {warning.mensaje}</Text>
          ))}
        </Stack>
      </Modal>
    </View>
  );
}

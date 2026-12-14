/**
 * Pseudonymized pregnant patient registration screen (no PII) with live age
 * computation, out-of-range (<10 or >55) non-blocking confirmation, DANE
 * municipality code, and duplicate detection.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { router } from 'expo-router';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  ErrorText,
  makeStyles,
  Modal,
  Text,
  TextField,
  useTheme,
} from '../../src/design-system';
import { useAuthStore } from '../../src/features/authentication';
import { validateBirthDate, type PatientSummary } from '../../src/features/patients';
import { getPatientService } from '../../src/features/patients/infrastructure/patient-services';
import {
  VoiceGuidanceDock,
  VoiceGuidanceScrollView,
  VoiceGuidedForm,
} from '../../src/features/voice-guidance';
import { ClinicalBadge } from '../../src/shared/components/clinical-badge';
import { DatePickerField } from '../../src/shared/components/date-picker-field';

const DEFAULT_MUNICIPALITY_CODE = '76001';
const FORM_TITLE = 'Registro de gestante';
const FORM_INSTRUCTION = 'Identificacion seudonimizada sin nombres ni documentos de identidad.';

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
  ageRow: {
    gap: t.space['1'],
    alignItems: 'flex-start',
  },
  duplicateCard: {
    borderColor: t.color.status.warning.fg,
  },
  duplicateContent: {
    gap: t.space['2'],
  },
}));

export default function PatientRegisterScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const user = useAuthStore((state) => state.user);

  const [birthDate, setBirthDate] = useState('');
  const [municipalityCode, setMunicipalityCode] = useState(DEFAULT_MUNICIPALITY_CODE);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Un error nuevo (otra identidad) se lee en voz alta si la guía por voz está activa.
  const submitErrors = useMemo(() => (errorMessage ? [errorMessage] : null), [errorMessage]);
  const [outOfRangeModalVisible, setOutOfRangeModalVisible] = useState(false);
  const [duplicates, setDuplicates] = useState<readonly PatientSummary[]>([]);

  const validation = useMemo(() => {
    if (!birthDate.trim()) {
      return null;
    }
    return validateBirthDate(birthDate.trim());
  }, [birthDate]);

  const executeRegistration = useCallback(
    async (confirmOutOfRange: boolean, skipDuplicateCheck: boolean): Promise<void> => {
      if (!user) {
        return;
      }
      setSubmitting(true);
      setErrorMessage(null);
      try {
        const service = await getPatientService();
        const normalizedBirth = birthDate.trim();
        const normalizedMunicipality = municipalityCode.trim() || DEFAULT_MUNICIPALITY_CODE;

        if (!skipDuplicateCheck) {
          const found = await service.findPotentialDuplicates(
            normalizedBirth,
            normalizedMunicipality,
          );
          if (found.length > 0) {
            setDuplicates(found);
            return;
          }
        }

        const result = await service.registerPatientOffline({
          birthDate: normalizedBirth,
          municipalityCode: normalizedMunicipality,
          userId: user.id,
          roleCode: DEFAULT_ROLE_CODE,
          confirmOutOfRangeAge: confirmOutOfRange,
        });

        if (!result.ok) {
          if (result.code === 'AGE_CONFIRMATION_REQUIRED') {
            setOutOfRangeModalVisible(true);
            return;
          }
          if (result.code === 'FORBIDDEN') {
            setErrorMessage('Su rol actual no tiene permisos para registrar gestantes.');
            return;
          }
          setErrorMessage('Ingrese una fecha valida en formato AAAA-MM-DD (no futura).');
          return;
        }

        router.replace(`/patients/${result.patient.id}/history`);
      } catch {
        setErrorMessage('No fue posible guardar la gestante localmente.');
      } finally {
        setSubmitting(false);
      }
    },
    [birthDate, municipalityCode, user],
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + theme.space['3'] }]}>
      <VoiceGuidanceDock>
        <VoiceGuidanceScrollView contentContainerStyle={styles.content}>
          <Text variant="titleMd">{FORM_TITLE}</Text>
          <Text variant="small" tone="secondary">
            {FORM_INSTRUCTION}
          </Text>
          <VoiceGuidedForm
            formId="patient-register"
            title={FORM_TITLE}
            instruction={FORM_INSTRUCTION}
            submitErrors={submitErrors}
          >
            <DatePickerField
              label="Fecha de nacimiento"
              value={birthDate}
              placeholder="1998-05-14"
              disallowFuture
              accessibilityLabel="Fecha de nacimiento"
              onChange={(value) => {
                setBirthDate(value);
                setDuplicates([]);
                setErrorMessage(null);
              }}
            />

            {validation?.ok ? (
              <View style={styles.ageRow}>
                <Text variant="bodyStrong">Edad calculada: {validation.ageYears} años</Text>
                {validation.requiresRangeConfirmation ? (
                  <ClinicalBadge tone="warning" label="Edad fuera de rango habitual (10-55)" />
                ) : (
                  <ClinicalBadge tone="success" label="Rango habitual" />
                )}
              </View>
            ) : null}

            <TextField
              label="Codigo DANE municipio"
              value={municipalityCode}
              onChangeText={(value) => {
                setMunicipalityCode(value);
                setDuplicates([]);
              }}
              placeholder="76001"
              keyboardType="number-pad"
              accessibilityLabel="Codigo DANE municipio"
            />

            {errorMessage ? <ErrorText message={errorMessage} /> : null}

            {duplicates.length > 0 ? (
              <Card style={styles.duplicateCard}>
                <View style={styles.duplicateContent}>
                  <Text variant="bodyStrong">Posibles gestantes duplicadas encontradas</Text>
                  {duplicates.map((item) => (
                    <Button
                      key={item.patient.id}
                      variant="secondary"
                      fullWidth
                      label={`Abrir ${item.patient.codigoCorto} (${item.patient.nacimientoFecha})`}
                      onPress={() => router.replace(`/patients/${item.patient.id}/history`)}
                    />
                  ))}
                  <Button
                    variant="primary"
                    fullWidth
                    label="Registrar como gestante nueva de todas formas"
                    onPress={() => {
                      void executeRegistration(true, true);
                    }}
                  />
                </View>
              </Card>
            ) : null}

            <Button
              variant="primary"
              fullWidth
              label="Guardar gestante"
              loading={submitting}
              disabled={submitting || !birthDate.trim()}
              onPress={() => {
                void executeRegistration(false, false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Guardar gestante"
            />

            <Button
              variant="ghost"
              fullWidth
              label="Volver"
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Cancelar"
            />
          </VoiceGuidedForm>
        </VoiceGuidanceScrollView>
      </VoiceGuidanceDock>

      <Modal
        visible={outOfRangeModalVisible}
        onDismiss={() => setOutOfRangeModalVisible(false)}
        title="Confirmar edad materna"
        description={`La edad calculada (${validation?.ok ? validation.ageYears : '-'} años) está fuera del rango habitual de 10 a 55 años. ¿Desea confirmar y continuar con el registro?`}
        actions={
          <>
            <Button
              variant="primary"
              fullWidth
              label="Confirmar"
              onPress={() => {
                setOutOfRangeModalVisible(false);
                void executeRegistration(true, true);
              }}
            />
            <Button
              variant="secondary"
              fullWidth
              label="Corregir"
              onPress={() => setOutOfRangeModalVisible(false)}
            />
          </>
        }
      />
    </View>
  );
}

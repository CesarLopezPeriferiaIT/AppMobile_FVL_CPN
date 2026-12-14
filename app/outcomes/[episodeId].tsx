/**
 * Obstetric and neonatal outcomes screen (APP_DESENLACE) with non-blocking
 * birth weight validation (300-6000 g) and atomic episode/pregnancy closure.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Chip,
  ErrorText,
  FieldLabel,
  makeStyles,
  Modal,
  Text,
  TextField,
  useTheme,
} from '../../src/design-system';
import { useAuthStore } from '../../src/features/authentication';
import { getClosureAuditService, type OutcomeCode } from '../../src/features/clinical-closure';
import {
  VoiceGuidanceDock,
  VoiceGuidanceScrollView,
  VoiceGuidedForm,
} from '../../src/features/voice-guidance';

const DEFAULT_ROLE_CODE = 1;
const OUTCOME_OPTIONS: readonly OutcomeCode[] = [
  'PARTO_VAGINAL',
  'CESAREA',
  'ABORTO',
  'MORTINATO',
  'REMISION_EXTERNA',
  'PERDIDA_SEGUIMIENTO',
];

const MATERNAL_STATES = [
  'VIVA_SIN_COMPLICACIONES',
  'MORBILIDAD_EXTREMA',
  'MUERTE_MATERNA',
] as const;

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.subtle,
  },
  content: {
    padding: t.space['4'],
    gap: t.space['3'],
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.space['1'],
  },
}));

const FORM_TITLE = 'Desenlace obstetrico y neonatal';
const FORM_INSTRUCTION =
  'Registra el cierre del episodio prenatal de forma offline y atoma en SQLCipher.';

export default function OutcomeScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const { episodeId } = useLocalSearchParams<{ episodeId: string }>();
  const user = useAuthStore((state) => state.user);

  const [codigo, setCodigo] = useState<OutcomeCode>('PARTO_VAGINAL');
  const [estadoMaterno, setEstadoMaterno] = useState<string>('VIVA_SIN_COMPLICACIONES');
  const [pesoText, setPesoText] = useState('');
  const [detalle, setDetalle] = useState('');
  const [confirmWeightModal, setConfirmWeightModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submitErrors = useMemo(() => (errorMessage ? [errorMessage] : null), [errorMessage]);
  const [submitting, setSubmitting] = useState(false);

  const submitOutcome = useCallback(
    async (confirmOutOfRangeWeight: boolean): Promise<void> => {
      if (!episodeId || !user) {
        return;
      }
      setSubmitting(true);
      setErrorMessage(null);
      try {
        const parsedWeight = pesoText.trim() ? Number(pesoText.trim()) : null;
        const service = await getClosureAuditService();
        const result = await service.registerOutcome({
          episodeId,
          codigo,
          estadoMaterno,
          pesoNacerG: parsedWeight,
          estadoNeonatal: parsedWeight !== null ? 'VIVO' : null,
          detalle: detalle.trim() || null,
          confirmOutOfRangeWeight,
          userId: user.id,
          roleCode: DEFAULT_ROLE_CODE,
        });

        if (!result.ok) {
          if (result.code === 'WEIGHT_CONFIRMATION_REQUIRED') {
            setConfirmWeightModal(true);
            return;
          }
          if (result.code === 'INVALID_WEIGHT') {
            setErrorMessage('Ingrese un peso entero positivo en gramos (ej. 3200).');
            return;
          }
          setErrorMessage('Su rol no tiene permiso para registrar desenlaces.');
          return;
        }
        router.back();
      } finally {
        setSubmitting(false);
      }
    },
    [episodeId, user, pesoText, codigo, estadoMaterno, detalle],
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + theme.space['3'] }]}>
      <VoiceGuidanceDock>
        <VoiceGuidanceScrollView contentContainerStyle={styles.content}>
          <Text variant="titleMd">{FORM_TITLE}</Text>
          <Text variant="small" tone="secondary">
            {FORM_INSTRUCTION}
          </Text>
          {/* Datos clínicos: la guía lee preguntas y errores, nunca las opciones elegidas. */}
          <VoiceGuidedForm
            formId="outcome"
            title={FORM_TITLE}
            instruction={FORM_INSTRUCTION}
            submitErrors={submitErrors}
            sensitive
          >
            <FieldLabel label="Tipo de desenlace" />
            <View style={styles.chips}>
              {OUTCOME_OPTIONS.map((option) => (
                <Chip
                  key={option}
                  label={option}
                  selected={codigo === option}
                  groupLabel="Tipo de desenlace"
                  onPress={() => setCodigo(option)}
                />
              ))}
            </View>

            <FieldLabel label="Estado materno" />
            <View style={styles.chips}>
              {MATERNAL_STATES.map((state) => (
                <Chip
                  key={state}
                  label={state}
                  selected={estadoMaterno === state}
                  groupLabel="Estado materno"
                  onPress={() => setEstadoMaterno(state)}
                />
              ))}
            </View>

            <TextField
              label="Peso al nacer (gramos, rango habitual 300-6000)"
              value={pesoText}
              onChangeText={setPesoText}
              keyboardType="number-pad"
              placeholder="3200"
            />

            <TextField
              label="Observaciones clinicas (sin PII)"
              value={detalle}
              onChangeText={setDetalle}
              multiline
            />

            {errorMessage ? <ErrorText message={errorMessage} /> : null}

            <Button
              variant="primary"
              fullWidth
              label="Guardar desenlace y cerrar episodio"
              loading={submitting}
              disabled={submitting}
              onPress={() => {
                void submitOutcome(false);
              }}
            />

            <Button variant="ghost" fullWidth label="Volver" onPress={() => router.back()} />
          </VoiceGuidedForm>
        </VoiceGuidanceScrollView>
      </VoiceGuidanceDock>

      <Modal
        visible={confirmWeightModal}
        onDismiss={() => setConfirmWeightModal(false)}
        title="Confirmar peso al nacer fuera de rango"
        description={`El peso ingresado (${pesoText} g) esta fuera del rango habitual de 300 a 6.000 g. Desea confirmar y guardar el desenlace?`}
        actions={
          <>
            <Button
              variant="primary"
              fullWidth
              label="Confirmar"
              onPress={() => {
                setConfirmWeightModal(false);
                void submitOutcome(true);
              }}
            />
            <Button
              variant="secondary"
              fullWidth
              label="Corregir"
              onPress={() => setConfirmWeightModal(false)}
            />
          </>
        }
      />
    </View>
  );
}

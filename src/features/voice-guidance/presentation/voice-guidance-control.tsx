/**
 * Voice guidance switch pinned to the bottom of every guided form, with a mute
 * button and access to the voice settings. Hidden when the organization flag is
 * off or the device cannot speak.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';

import {
  Button,
  Chip,
  focusRingStyle,
  Icon,
  IconButton,
  makeStyles,
  Modal,
  SegmentedControl,
  Stack,
  Text,
  useFocusRing,
} from '../../../design-system';
import { RATE_OPTIONS, VOLUME_OPTIONS } from '../domain/voice-preferences';
import { useVoiceGuidance } from './voice-guidance-provider';

const VOICE_TEST_TEXT = 'Así sonará la guía por voz en los formularios.';
const VOLUME_LABELS = ['Bajo', 'Medio', 'Alto'] as const;
const MAX_LISTED_VOICES = 6;

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['2'],
    alignSelf: 'stretch',
  },
  switch: {
    flex: 1,
    minHeight: t.touchMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['2'],
    paddingHorizontal: t.space['3'],
    borderRadius: t.radius.full,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.color.border.default,
    backgroundColor: t.color.bg.surface,
  },
  switchOn: {
    borderColor: t.color.border.brand,
    backgroundColor: t.color.bg.subtle,
  },
  focus: focusRingStyle(t),
  switchText: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space['2'] },
}));

export const VoiceGuidanceControl = (): ReactElement | null => {
  const voice = useVoiceGuidance();
  const styles = useStyles();
  const { focused, focusHandlers } = useFocusRing();
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (!voice.available) {
    return null;
  }
  const on = voice.preferences.enabled;
  const paused = on && voice.screenReaderActive;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Guía por voz"
        accessibilityState={{ checked: on }}
        accessibilityHint={
          paused ? 'En pausa mientras el lector de pantalla está activo' : undefined
        }
        onPress={() => voice.setEnabled(!on)}
        {...focusHandlers}
        style={[styles.switch, on ? styles.switchOn : null, focused ? styles.focus : null]}
      >
        <Icon name={on ? 'volume-high' : 'volume-off'} tone={on ? 'brand' : 'secondary'} />
        <View style={styles.switchText}>
          <Text variant="label">{on ? 'Guía por voz activada' : 'Guía por voz desactivada'}</Text>
          {paused ? (
            <Text variant="caption" tone="secondary">
              En pausa: el lector de pantalla está activo
            </Text>
          ) : null}
        </View>
      </Pressable>
      {on ? (
        <IconButton
          icon="stop-circle-outline"
          accessibilityLabel="Silenciar lectura"
          onPress={voice.cancel}
        />
      ) : null}
      <IconButton
        icon="tune-variant"
        accessibilityLabel="Ajustes de voz"
        onPress={() => setSettingsOpen(true)}
      />
      <VoiceSettingsModal visible={settingsOpen} onDismiss={() => setSettingsOpen(false)} />
    </View>
  );
};

const VoiceSettingsModal = ({
  visible,
  onDismiss,
}: {
  readonly visible: boolean;
  readonly onDismiss: () => void;
}): ReactElement => {
  const voice = useVoiceGuidance();
  const styles = useStyles();
  const { preferences } = voice;
  const volumeIndex = VOLUME_OPTIONS.findIndex((v) => v === preferences.volume);

  return (
    <Modal
      visible={visible}
      onDismiss={onDismiss}
      title="Ajustes de voz"
      actions={
        <>
          <Button
            variant="secondary"
            fullWidth
            icon="volume-high"
            label="Probar voz"
            onPress={() => voice.testVoice(VOICE_TEST_TEXT)}
          />
          <Button variant="primary" fullWidth label="Listo" onPress={onDismiss} />
        </>
      }
    >
      <Stack gap="4">
        <SegmentedControl
          label="Guía por voz"
          options={[
            { value: 'on', label: 'Activada' },
            { value: 'off', label: 'Desactivada' },
          ]}
          value={preferences.enabled ? 'on' : 'off'}
          onChange={(value) => voice.setEnabled(value === 'on')}
        />
        <SegmentedControl
          label="Velocidad"
          options={RATE_OPTIONS.map((rate) => ({ value: String(rate), label: `${rate}x` }))}
          value={String(preferences.rate)}
          onChange={(value) => voice.updatePreferences({ rate: Number(value) })}
        />
        <SegmentedControl
          label="Volumen"
          options={VOLUME_OPTIONS.map((volume, index) => ({
            value: String(volume),
            label: VOLUME_LABELS[index],
          }))}
          value={volumeIndex >= 0 ? String(preferences.volume) : null}
          onChange={(value) => voice.updatePreferences({ volume: Number(value) })}
        />
        {voice.voices.length > 0 ? (
          <Stack gap="2">
            <Text variant="label">Voz</Text>
            <View style={styles.chips}>
              <Chip
                label="Predeterminada"
                selected={preferences.voiceId === null}
                onPress={() => voice.updatePreferences({ voiceId: null })}
              />
              {voice.voices.slice(0, MAX_LISTED_VOICES).map((item) => (
                <Chip
                  key={item.id}
                  label={`${item.name} (${item.language})`}
                  selected={preferences.voiceId === item.id}
                  onPress={() => voice.updatePreferences({ voiceId: item.id })}
                />
              ))}
            </View>
          </Stack>
        ) : null}
      </Stack>
    </Modal>
  );
};

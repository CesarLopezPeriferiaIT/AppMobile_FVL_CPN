/**
 * PIN screen shown while the app is locked; the PIN is checked on the fourth digit and the
 * link below the pad leads to the email sign in.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';
import { View } from 'react-native';

import { makeStyles, Text, TextButton, useTheme } from '../../../../design-system';
import { remainingAttemptsMessage, WRONG_PIN_TITLE } from '../auth-messages';
import { PinBoxes, PinPad } from '../components/pin-pad';
import { PinMessage, PinScreenLayout } from '../components/pin-screen-layout';
import { usePinUnlock } from '../hooks/use-pin-unlock';
import { AUTH_TEXTS } from '../auth-texts';
import { VoiceGuidedForm } from '../../../voice-guidance';

export const PinUnlockScreen = (): ReactElement => {
  const pin = usePinUnlock();
  const theme = useTheme();
  const styles = useStyles();

  return (
    // [NO DEFINIDO EN DS] 56 no es un paso de espacio; se compone con tokens (40 + 16).
    <PinScreenLayout title={AUTH_TEXTS.enterPin} topSpacing={theme.space['10'] + theme.space['4']}>
      {/* Los dígitos del PIN nunca se leen: solo el título y los mensajes. */}
      <VoiceGuidedForm
        formId="pin"
        title={AUTH_TEXTS.enterPin}
        liveMessage={
          pin.isWrongPin && pin.remainingAttempts !== null
            ? `${WRONG_PIN_TITLE}. ${remainingAttemptsMessage(pin.remainingAttempts)}`
            : pin.message
        }
        showControl={false}
      >
        {/* El rojo se quita en cuanto se teclea el siguiente intento. */}
        <PinBoxes filled={pin.length} error={pin.isWrongPin && pin.length === 0} />
        {pin.isWrongPin && pin.remainingAttempts !== null ? (
          <View
            style={styles.wrongPin}
            accessible
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text variant="body" tone="critical" align="center">
              {WRONG_PIN_TITLE}
            </Text>
            <Text variant="small" tone="critical" align="center">
              {remainingAttemptsMessage(pin.remainingAttempts)}
            </Text>
          </View>
        ) : pin.message ? (
          <PinMessage message={pin.message} />
        ) : null}
        <PinPad onDigit={pin.pressDigit} onDelete={pin.deleteDigit} disabled={pin.isVerifying} />
        <TextButton
          label={AUTH_TEXTS.useEmail}
          onPress={pin.useEmail}
          disabled={pin.isVerifying}
          style={styles.linkButton}
        />
      </VoiceGuidedForm>
    </PinScreenLayout>
  );
};

const useStyles = makeStyles((t) => ({
  wrongPin: {
    alignItems: 'center',
    gap: t.space['1'],
  },
  linkButton: {
    alignSelf: 'center',
    paddingHorizontal: t.space['2'],
  },
}));

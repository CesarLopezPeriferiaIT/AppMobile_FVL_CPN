/**
 * PIN creation screen: the PIN is typed twice and saved only when both entries
 * match. There is no way to skip this step.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';

import { makeStyles, useTheme } from '../../../../design-system';
import { PinBoxes, PinPad } from '../components/pin-pad';
import { PinMessage, PinScreenLayout } from '../components/pin-screen-layout';
import { usePinSetup } from '../hooks/use-pin-setup';
import { AUTH_TEXTS } from '../auth-texts';
import { VoiceGuidedForm } from '../../../voice-guidance';

export const PinSetupScreen = (): ReactElement => {
  const pin = usePinSetup();
  const theme = useTheme();
  const styles = useStyles();

  const title = pin.step === 'create' ? AUTH_TEXTS.createPin : AUTH_TEXTS.confirmPin;
  return (
    <PinScreenLayout
      title={title}
      // [NO DEFINIDO EN DS] 48 no es un paso de espacio; se compone con tokens (40 + 8).
      topSpacing={theme.space['10'] + theme.space['2']}
      contentStyle={styles.setupContent}
    >
      {/* Los dígitos del PIN nunca se leen: solo el título y los mensajes. */}
      <VoiceGuidedForm
        key={title}
        formId="pin"
        title={title}
        liveMessage={pin.message}
        showControl={false}
      >
        <PinBoxes filled={pin.length} />
        {pin.message ? <PinMessage message={pin.message} /> : null}
        <PinPad onDigit={pin.pressDigit} onDelete={pin.deleteDigit} disabled={pin.isSaving} />
      </VoiceGuidedForm>
    </PinScreenLayout>
  );
};

const useStyles = makeStyles((t) => ({
  setupContent: {
    gap: t.space['10'],
  },
}));

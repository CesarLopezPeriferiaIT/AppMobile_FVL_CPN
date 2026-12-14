/**
 * Discreet notice shown while the server session must be renewed. Local use
 * goes on; the action opens the login in reauthentication mode. Built with the
 * design system Notice and TextButton.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';
import { View } from 'react-native';

import { makeStyles, Notice, TextButton } from '../../../../design-system';
import { REAUTH_BANNER_MESSAGE } from '../auth-messages';
import { useAuthStore } from '../auth-store';
import { AUTH_TEXTS } from '../auth-texts';

const useStyles = makeStyles((t) => ({
  banner: {
    gap: t.space['1'],
  },
  action: {
    alignSelf: 'flex-end',
  },
}));

export const ReauthBanner = (): ReactElement | null => {
  const styles = useStyles();
  const syncStatus = useAuthStore((state) => state.syncStatus);
  const openLogin = useAuthStore((state) => state.openLogin);

  if (syncStatus !== 'reauth-required') {
    return null;
  }
  return (
    <View style={styles.banner}>
      <Notice tone="info" message={REAUTH_BANNER_MESSAGE} />
      <TextButton
        label={AUTH_TEXTS.signInShort}
        style={styles.action}
        onPress={() => openLogin()}
        accessibilityRole="button"
        accessibilityLabel={AUTH_TEXTS.signInToSync}
      />
    </View>
  );
};

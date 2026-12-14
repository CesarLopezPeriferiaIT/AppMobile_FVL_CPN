/**
 * Email sign in screen: asks for the email and opens the registration.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { Stack } from 'expo-router';
import type { ReactElement } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, makeStyles, Text } from '../../../../design-system';
import { Notice } from '../../../../shared/components/notice';
import { LoginBranding } from '../components/auth-branding';
import { FormField } from '../components/form-field';
import { FORM_BOTTOM_SPACING, FORM_TOP_SPACING } from '../form-layout';
import { useEmailSignIn } from '../hooks/use-email-sign-in';
import { AUTH_TEXTS } from '../auth-texts';
import {
  VoiceGuidanceDock,
  VoiceGuidanceScrollView,
  VoiceGuidedForm,
} from '../../../voice-guidance';

export const EmailSignInScreen = (): ReactElement => {
  const form = useEmailSignIn();
  const insets = useSafeAreaInsets();
  const styles = useStyles();

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ statusBarStyle: 'dark' }} />
      <KeyboardAvoidingView
        style={styles.keyboardAvoider}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <VoiceGuidanceDock>
          <VoiceGuidanceScrollView
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingTop: insets.top + FORM_TOP_SPACING,
                paddingBottom: insets.bottom + FORM_BOTTOM_SPACING,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            <LoginBranding />
            <VoiceGuidedForm
              formId="email-sign-in"
              title={AUTH_TEXTS.signIn}
              liveMessage={form.formError ?? form.confirmedMessage ?? form.reasonMessage}
            >
              {form.reasonMessage ? <Notice message={form.reasonMessage} inline /> : null}
              {form.confirmedMessage ? (
                <Text variant="body" align="center" accessibilityLiveRegion="polite">
                  {form.confirmedMessage}
                </Text>
              ) : null}

              <FormField
                label={AUTH_TEXTS.emailLabel}
                value={form.email}
                onChangeText={form.setEmail}
                onBlur={form.onEmailBlur}
                onSubmitEditing={form.submit}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                sensitive
                returnKeyType="send"
                editable={!form.isSubmitting}
                error={form.emailError}
              />

              {form.formError ? <Notice message={form.formError} inline /> : null}

              <View style={styles.actions}>
                <Button
                  label={AUTH_TEXTS.sendCode}
                  variant="primary"
                  fullWidth
                  onPress={form.submit}
                  disabled={!form.canSubmit}
                  loading={form.isSubmitting}
                  accessibilityLabel={AUTH_TEXTS.sendCode}
                  accessibilityState={{ disabled: !form.canSubmit, busy: form.isSubmitting }}
                />
                <Button
                  label={AUTH_TEXTS.register}
                  variant="ghost"
                  fullWidth
                  onPress={form.openRegistration}
                  disabled={form.isSubmitting}
                  accessibilityLabel={AUTH_TEXTS.register}
                />
                {form.canReturnToPin ? (
                  <Button
                    label={AUTH_TEXTS.backToPin}
                    variant="ghost"
                    fullWidth
                    onPress={form.returnToPin}
                    disabled={form.isSubmitting}
                    accessibilityLabel={AUTH_TEXTS.backToPin}
                  />
                ) : null}
              </View>
            </VoiceGuidedForm>
          </VoiceGuidanceScrollView>
        </VoiceGuidanceDock>
      </KeyboardAvoidingView>
    </View>
  );
};

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.canvas,
  },
  keyboardAvoider: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: t.space['4'],
    gap: t.space['4'],
  },
  actions: {
    marginTop: 'auto',
    paddingTop: t.space['6'],
    gap: t.space['3'],
  },
}));

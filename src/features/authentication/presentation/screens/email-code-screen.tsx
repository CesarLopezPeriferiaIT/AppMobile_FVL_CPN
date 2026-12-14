/**
 * Email code screen for sign in and email confirmation.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, makeStyles, Text } from '../../../../design-system';
import { getEmailIssue, normalizeEmail } from '../../domain/credentials-rules';
import { FormField } from '../components/form-field';
import { FORM_BOTTOM_SPACING, FORM_TOP_SPACING } from '../form-layout';
import { formatCountdown, useEmailCode, type EmailCodeMode } from '../hooks/use-email-code';
import { AUTH_TEXTS } from '../auth-texts';
import {
  VoiceGuidanceDock,
  VoiceGuidanceScrollView,
  VoiceGuidedForm,
} from '../../../voice-guidance';

const EmailCodeForm = ({
  email,
  mode,
}: {
  readonly email: string;
  readonly mode: EmailCodeMode;
}): ReactElement => {
  const form = useEmailCode(email, mode);
  const submitLabel = mode === 'register' ? AUTH_TEXTS.confirmCode : AUTH_TEXTS.signIn;
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const canResend = form.resendInSeconds === 0 && !form.isResending && !form.isSubmitting;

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
            {/* La instrucción visible incluye el correo: no se lee en voz alta (dato personal). */}
            <VoiceGuidedForm
              formId="email-code"
              title={AUTH_TEXTS.codeTitle}
              liveMessage={form.notice}
            >
              <Text variant="titleMd" align="center" accessibilityRole="header">
                {AUTH_TEXTS.codeTitle}
              </Text>
              <Text variant="body" tone="secondary" align="center">
                {AUTH_TEXTS.codeHint(form.codeLength, email)}
              </Text>

              <FormField
                label={AUTH_TEXTS.codeLabel}
                value={form.code}
                onChangeText={form.setCode}
                onSubmitEditing={form.submit}
                maxLength={form.codeLength}
                keyboardType={form.isNumeric ? 'number-pad' : 'default'}
                autoCapitalize={form.isNumeric ? 'none' : 'characters'}
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                sensitive
                returnKeyType="go"
                editable={!form.isSubmitting}
                error={form.error}
              />
              {form.notice ? (
                <Text variant="small" align="center" accessibilityLiveRegion="polite">
                  {form.notice}
                </Text>
              ) : null}

              {mode === 'sign-in' ? (
                <Button
                  label={
                    form.resendInSeconds > 0
                      ? AUTH_TEXTS.resendCodeIn(formatCountdown(form.resendInSeconds))
                      : AUTH_TEXTS.resendCode
                  }
                  variant="ghost"
                  fullWidth
                  onPress={form.resend}
                  disabled={!canResend}
                  loading={form.isResending}
                  accessibilityLabel={AUTH_TEXTS.resendCode}
                  accessibilityState={{ disabled: !canResend }}
                />
              ) : null}

              <View style={styles.actions}>
                <Button
                  label={submitLabel}
                  variant="primary"
                  fullWidth
                  onPress={form.submit}
                  disabled={!form.canSubmit}
                  loading={form.isSubmitting}
                  accessibilityLabel={submitLabel}
                  accessibilityState={{ disabled: !form.canSubmit, busy: form.isSubmitting }}
                />
                <Button
                  label={AUTH_TEXTS.changeEmail}
                  variant="ghost"
                  fullWidth
                  onPress={() => router.back()}
                  disabled={form.isSubmitting}
                  accessibilityLabel={AUTH_TEXTS.changeEmail}
                />
              </View>
            </VoiceGuidedForm>
          </VoiceGuidanceScrollView>
        </VoiceGuidanceDock>
      </KeyboardAvoidingView>
    </View>
  );
};

export const EmailCodeScreen = (): ReactElement => {
  const params = useLocalSearchParams<{ email?: string; mode?: string }>();
  const email = typeof params.email === 'string' ? normalizeEmail(params.email) : '';
  if (getEmailIssue(email)) {
    return <Redirect href="/email-sign-in" />;
  }
  const mode: EmailCodeMode = params.mode === 'register' ? 'register' : 'sign-in';
  return <EmailCodeForm key={`${mode}:${email}`} email={email} mode={mode} />;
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

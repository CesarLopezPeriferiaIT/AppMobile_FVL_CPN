/**
 * Registration screen: email, role, location and the two consents, validated on submit.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { Stack } from 'expo-router';
import { useMemo, type ReactElement } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, makeStyles } from '../../../../design-system';
import { Notice } from '../../../../shared/components/notice';
import { LoginBranding } from '../components/auth-branding';
import { FormField } from '../components/form-field';
import { FORM_BOTTOM_SPACING, FORM_TOP_SPACING } from '../form-layout';
import { SelectField } from '../components/select-field';
import { TermsSection } from '../components/terms-section';
import { DATA_AUTHORIZATION_CONTENT } from '../data-authorization-content';
import { useRegistration } from '../hooks/use-registration';
import { AUTH_TEXTS } from '../auth-texts';
import {
  VoiceGuidanceDock,
  VoiceGuidanceScrollView,
  VoiceGuidedForm,
} from '../../../voice-guidance';

export const RegistrationScreen = (): ReactElement => {
  const form = useRegistration();
  const insets = useSafeAreaInsets();
  const isBusy = form.isSubmitting;
  // Errores visibles tras enviar: la guía por voz lee cuántos hay y el primero.
  const submitErrors = useMemo(
    () =>
      [
        form.emailError,
        form.roleError,
        form.departmentError,
        form.municipalityError,
        form.termsError,
        form.dataAuthorizationError,
        form.formError,
      ].filter((message): message is string => Boolean(message)),
    [
      form.emailError,
      form.roleError,
      form.departmentError,
      form.municipalityError,
      form.termsError,
      form.dataAuthorizationError,
      form.formError,
    ],
  );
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
              formId="registration"
              title={AUTH_TEXTS.register}
              submitErrors={submitErrors}
              liveMessage={form.catalogError}
            >
              <FormField
                label={AUTH_TEXTS.emailLabel}
                value={form.email}
                onChangeText={form.setEmail}
                onBlur={form.onEmailBlur}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                sensitive
                returnKeyType="next"
                editable={!isBusy}
                error={form.emailError}
              />
              <SelectField
                label={AUTH_TEXTS.roleLabel}
                value={form.roleCode}
                options={form.roles.map((role) => ({ value: role.code, label: role.name }))}
                onSelect={form.selectRole}
                error={form.roleError}
                disabled={isBusy}
                loading={form.isLoadingCatalogs}
              />
              <SelectField
                label={AUTH_TEXTS.departmentLabel}
                value={form.departmentCode}
                options={form.departments.map((department) => ({
                  value: department.code,
                  label: department.name,
                }))}
                onSelect={form.selectDepartment}
                error={form.departmentError}
                disabled={isBusy}
                loading={form.isLoadingCatalogs}
              />
              <SelectField
                label={AUTH_TEXTS.municipalityLabel}
                value={form.municipalityCode}
                options={form.municipalities.map((municipality) => ({
                  value: municipality.code,
                  label: municipality.name,
                }))}
                onSelect={form.selectMunicipality}
                error={form.municipalityError}
                disabled={isBusy || form.departmentCode === null}
                loading={form.isLoadingMunicipalities}
              />

              {form.catalogError ? (
                <View style={styles.inlineGroup}>
                  <Notice message={form.catalogError} inline />
                  <Button
                    label={AUTH_TEXTS.retry}
                    variant="ghost"
                    fullWidth
                    onPress={form.retryCatalogs}
                    accessibilityLabel={AUTH_TEXTS.retry}
                  />
                </View>
              ) : null}

              <TermsSection
                accepted={form.termsAccepted}
                onToggle={form.toggleTerms}
                onAccept={form.acceptTerms}
                disabled={isBusy}
                error={form.termsError}
              />
              <TermsSection
                accepted={form.dataAuthorized}
                onToggle={form.toggleDataAuthorization}
                onAccept={form.acceptDataAuthorization}
                disabled={isBusy}
                content={DATA_AUTHORIZATION_CONTENT}
                error={form.dataAuthorizationError}
              />

              {form.formError ? <Notice message={form.formError} inline /> : null}

              <View style={styles.actions}>
                <Button
                  label={AUTH_TEXTS.register}
                  variant="primary"
                  fullWidth
                  onPress={form.submit}
                  disabled={form.isSubmitting}
                  loading={form.isSubmitting}
                  accessibilityLabel={AUTH_TEXTS.register}
                  accessibilityState={{ disabled: form.isSubmitting, busy: form.isSubmitting }}
                />
                <Button
                  label={AUTH_TEXTS.back}
                  variant="ghost"
                  fullWidth
                  onPress={form.returnToSignIn}
                  disabled={isBusy}
                  accessibilityLabel={AUTH_TEXTS.back}
                />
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
  inlineGroup: {
    gap: t.space['1'],
  },
  actions: {
    marginTop: 'auto',
    paddingTop: t.space['6'],
    gap: t.space['3'],
  },
}));

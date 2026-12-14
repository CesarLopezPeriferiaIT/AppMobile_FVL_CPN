/**
 * Consent checkbox with its link and centered dialog (Salir / Continuar), used for the terms
 * and the personal data authorization. Built with the design system Checkbox, TextButton,
 * Button and Text; the dialog is styled with the DS modal tokens.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { useState, type ReactElement } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import {
  Button,
  Checkbox,
  ErrorText,
  makeStyles,
  Text,
  TextButton,
} from '../../../../design-system';
import { scrollThumbOf, type ScrollMetrics } from '../scroll-thumb';
import { TERMS_CONTENT, type ConsentContent } from '../terms-content';
import { AUTH_TEXTS } from '../auth-texts';

const DIALOG_HEIGHT_RATIO = 0.6;

export type TermsSectionProps = {
  readonly accepted: boolean;
  readonly onToggle: () => void;
  readonly onAccept: () => void;
  readonly disabled: boolean;
  readonly content?: ConsentContent;
  readonly error?: string | null;
};

const useStyles = makeStyles((t) => ({
  section: {
    gap: t.space['1'],
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: t.space['6'],
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: t.color.bg.overlay,
  },
  dialog: {
    borderRadius: t.component.modal.radius,
    paddingTop: t.space['6'],
    paddingBottom: t.space['5'],
    paddingHorizontal: t.space['5'],
    gap: t.space['4'],
    backgroundColor: t.color.bg.surface,
    ...t.elevation.modal,
  },
  body: {
    flex: 1,
  },
  textContent: {
    paddingRight: t.space['3'],
  },
  thumb: {
    position: 'absolute',
    right: 0,
    width: t.size.progressBar,
    borderRadius: t.radius.full,
    backgroundColor: t.color.bg.brand,
  },
  actions: {
    flexDirection: 'row',
    gap: t.space['3'],
  },
  action: {
    flex: 1,
  },
}));

export const TermsSection = ({
  accepted,
  onToggle,
  onAccept,
  disabled,
  content = TERMS_CONTENT,
  error = null,
}: TermsSectionProps): ReactElement => {
  const styles = useStyles();
  const [isOpen, setOpen] = useState(false);
  const [metrics, setMetrics] = useState<ScrollMetrics>({ visible: 0, content: 0, offset: 0 });
  const { height: windowHeight } = useWindowDimensions();
  const thumb = scrollThumbOf(metrics);

  const close = (): void => setOpen(false);
  const accept = (): void => {
    onAccept();
    setOpen(false);
  };

  return (
    <View style={styles.section}>
      <Checkbox
        label={content.checkboxLabel}
        checked={accepted}
        onChange={() => onToggle()}
        disabled={disabled}
      />
      {error ? <ErrorText message={error} /> : null}
      <TextButton
        label={content.linkLabel}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={content.linkLabel}
      />
      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={close}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={styles.overlay}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={AUTH_TEXTS.closeWithoutAccepting}
          />
          <View
            style={[styles.dialog, { height: windowHeight * DIALOG_HEIGHT_RATIO }]}
            accessibilityViewIsModal
          >
            <Text variant="titleSm" align="center" accessibilityRole="header">
              {content.title}
            </Text>
            <View
              style={styles.body}
              testID="consent-body"
              onLayout={(event: LayoutChangeEvent) => {
                const visible = event.nativeEvent.layout.height;
                setMetrics((current) => ({ ...current, visible }));
              }}
            >
              <ScrollView
                testID="consent-scroll"
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                contentContainerStyle={styles.textContent}
                onContentSizeChange={(_width, height) =>
                  setMetrics((current) => ({ ...current, content: height }))
                }
                onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
                  const offset = event.nativeEvent.contentOffset.y;
                  setMetrics((current) => ({ ...current, offset }));
                }}
              >
                <Text variant="body">{content.text}</Text>
              </ScrollView>
              {thumb ? (
                <View
                  testID="consent-scroll-thumb"
                  style={[styles.thumb, { height: thumb.height, top: thumb.top }]}
                  importantForAccessibility="no"
                />
              ) : null}
            </View>
            <View style={styles.actions}>
              <Button
                label={AUTH_TEXTS.exitDialog}
                variant="secondary"
                onPress={close}
                style={styles.action}
                accessibilityRole="button"
                accessibilityLabel={AUTH_TEXTS.exitDialog}
              />
              <Button
                label={AUTH_TEXTS.continueDialog}
                variant="primary"
                onPress={accept}
                style={styles.action}
                accessibilityRole="button"
                accessibilityLabel={AUTH_TEXTS.continueDialog}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

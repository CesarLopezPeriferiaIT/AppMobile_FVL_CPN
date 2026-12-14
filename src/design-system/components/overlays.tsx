/**
 * Overlays of the DS: Modal (dialog with backdrop, close button, title, body and
 * actions; closes with the Android back button) and Toast (brief confirmation,
 * fades in with the DS motion and respects "reduce motion").
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal as NativeModal,
  Pressable,
  View,
} from 'react-native';

import { makeStyles, useTheme } from '../theme/theme-provider';
import { IconButton } from './button';
import { Text } from './text';

const useOverlayStyles = makeStyles((t) => ({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: t.space['5'],
    backgroundColor: t.color.bg.overlay,
  },
  dismiss: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  modal: {
    width: '100%',
    maxWidth: t.size.modalMaxWidth,
    padding: t.component.modal.padding,
    borderRadius: t.component.modal.radius,
    backgroundColor: t.color.bg.surface,
    gap: t.space['3'],
    ...t.elevation.modal,
  },
  close: { position: 'absolute', top: t.space['3'], right: t.space['3'] },
  title: { paddingRight: t.space['8'] },
  actions: { gap: t.space['2'], marginTop: t.space['2'] },
  toast: {
    position: 'absolute',
    left: t.space['5'],
    right: t.space['5'],
    bottom: t.space['6'],
    paddingHorizontal: t.space['5'],
    paddingVertical: t.space['3'],
    borderRadius: t.component.toast.radius,
    backgroundColor: t.component.toast.bg,
    ...t.elevation.toast,
  },
}));

export type ModalProps = {
  readonly visible: boolean;
  readonly title: string;
  readonly onDismiss: () => void;
  readonly description?: string;
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  readonly dismissable?: boolean;
};

export const Modal = ({
  visible,
  title,
  onDismiss,
  description,
  children,
  actions,
  dismissable = true,
}: ModalProps): ReactElement => {
  const styles = useOverlayStyles();
  return (
    <NativeModal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={dismissable ? onDismiss : () => undefined}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        {dismissable ? (
          <Pressable
            style={styles.dismiss}
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Cerrar diálogo"
          />
        ) : null}
        <View style={styles.modal} accessibilityViewIsModal accessibilityRole="none">
          {dismissable ? (
            <View style={styles.close}>
              <IconButton icon="close" accessibilityLabel="Cerrar" onPress={onDismiss} />
            </View>
          ) : null}
          <Text variant="titleMd" style={styles.title}>
            {title}
          </Text>
          {description ? (
            <Text variant="body" tone="secondary">
              {description}
            </Text>
          ) : null}
          {children}
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
      </View>
    </NativeModal>
  );
};

export type ToastProps = {
  readonly message: string;
  readonly visible: boolean;
};

export const Toast = ({ message, visible }: ToastProps): ReactElement | null => {
  const theme = useTheme();
  const styles = useOverlayStyles();
  const [opacity] = useState(() => new Animated.Value(visible ? 1 : 0));
  // true cuando el toast terminó de ocultarse; se actualiza solo en el callback de la animación.
  const [settledHidden, setSettledHidden] = useState(!visible);

  useEffect(() => {
    let active = true;
    if (visible) {
      AccessibilityInfo.announceForAccessibility(message);
    }
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!active) return;
        const [x1, y1, x2, y2] = theme.motion.easing.standard;
        Animated.timing(opacity, {
          toValue: visible ? 1 : 0,
          duration: reduce ? 0 : theme.motion.duration.fast,
          easing: Easing.bezier(x1, y1, x2, y2),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && active) setSettledHidden(!visible);
        });
      });
    return () => {
      active = false;
    };
  }, [visible, message, opacity, theme]);

  if (!visible && settledHidden) return null;
  return (
    <Animated.View
      style={[styles.toast, { opacity }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      pointerEvents="none"
    >
      <Text variant="small" tone="onBrand">
        {message}
      </Text>
    </Animated.View>
  );
};

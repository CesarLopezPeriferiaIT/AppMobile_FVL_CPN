/**
 * Numeric keypad and digit boxes of the PIN screens; the PIN is checked on the fourth
 * digit, with no confirm key. Every measure is derived from design system tokens.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, makeStyles, Text, type Theme } from '../../../../design-system';
import { PIN_LENGTH } from '../../domain/pin-rules';
import { AUTH_TEXTS } from '../auth-texts';

const DIGIT_ROWS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const KEYS_PER_ROW = 3;

// PENDIENTE: medidas estimadas de las pantallas de PIN del Figma; confirmar con el Figma.
// Geometría del teclado y las casillas derivada de los tokens del DS.
const pinGeometry = (t: Theme) => {
  const keyWidth = t.size.control * 2 + t.space['2']; // 104
  const keyGap = t.space['3']; // 12
  const boxHeight = t.size.control + t.space['2']; // 56
  const boxPadding = t.space['2'];
  const dot = t.space['3']; // 12
  return {
    keyWidth,
    keyHeight: t.size.control + t.space['5'], // 68
    keyGap,
    padWidth: keyWidth * KEYS_PER_ROW + keyGap * (KEYS_PER_ROW - 1),
    boxWidth: t.size.control + t.space['1'], // 52
    boxHeight,
    boxPadding,
    dot,
    // El punto queda centrado en la casilla; la raya, abajo.
    dotMargin: (boxHeight - dot) / 2 - boxPadding,
  };
};

const useStyles = makeStyles((t) => {
  const g = pinGeometry(t);
  return {
    boxes: {
      flexDirection: 'row',
      gap: t.space['4'],
    },
    box: {
      width: g.boxWidth,
      height: g.boxHeight,
      borderRadius: t.component.field.radius,
      borderWidth: t.borderWidth.hairline,
      borderColor: t.color.border.subtle,
      backgroundColor: t.color.bg.surface,
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingBottom: g.boxPadding,
    },
    boxError: {
      borderColor: t.color.border.critical,
    },
    boxDash: {
      width: t.space['4'],
      height: t.borderWidth.hairline,
      backgroundColor: t.color.border.default,
    },
    boxDot: {
      width: g.dot,
      height: g.dot,
      borderRadius: t.radius.full,
      marginBottom: g.dotMargin,
      backgroundColor: t.color.text.primary,
    },
    pad: {
      width: g.padWidth,
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: t.space['2'],
    },
    key: {
      width: g.keyWidth,
      height: Math.max(g.keyHeight, t.touchMin),
      borderRadius: t.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    keyPressed: {
      backgroundColor: t.component.button.ghost.bg.pressed,
    },
    keyDisabled: {
      opacity: t.opacity.disabled,
    },
  };
});

type PinPadProps = {
  readonly onDigit: (digit: string) => void;
  readonly onDelete: () => void;
  readonly disabled: boolean;
};

type KeyProps = {
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled: boolean;
  readonly children: ReactElement;
};

const Key = ({ label, onPress, disabled, children }: KeyProps): ReactElement => {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.key,
        pressed && styles.keyPressed,
        disabled && styles.keyDisabled,
      ]}
    >
      {children}
    </Pressable>
  );
};

const DigitKey = ({
  digit,
  onDigit,
  disabled,
}: {
  readonly digit: string;
  readonly onDigit: (digit: string) => void;
  readonly disabled: boolean;
}): ReactElement => (
  <Key label={AUTH_TEXTS.digitKey(digit)} onPress={() => onDigit(digit)} disabled={disabled}>
    <Text variant="display">{digit}</Text>
  </Key>
);

type PinBoxesProps = {
  readonly filled: number;
  readonly error?: boolean;
};

export const PinBoxes = ({ filled, error = false }: PinBoxesProps): ReactElement => {
  const styles = useStyles();
  return (
    <View
      style={styles.boxes}
      accessible
      accessibilityLabel={`${filled} de ${PIN_LENGTH} dígitos ingresados`}
    >
      {Array.from({ length: PIN_LENGTH }, (_, index) => (
        <View key={index} style={[styles.box, error && styles.boxError]}>
          <View style={index < filled ? styles.boxDot : styles.boxDash} />
        </View>
      ))}
    </View>
  );
};

export const PinPad = ({ onDigit, onDelete, disabled }: PinPadProps): ReactElement => {
  const styles = useStyles();
  return (
    <View style={styles.pad}>
      {DIGIT_ROWS.map((digit) => (
        <DigitKey key={digit} digit={digit} onDigit={onDigit} disabled={disabled} />
      ))}
      <Key label={AUTH_TEXTS.deleteDigit} onPress={onDelete} disabled={disabled}>
        <Icon name="backspace-outline" size="md" />
      </Key>
      <DigitKey digit="0" onDigit={onDigit} disabled={disabled} />
      <View style={styles.key} accessibilityElementsHidden importantForAccessibility="no" />
    </View>
  );
};

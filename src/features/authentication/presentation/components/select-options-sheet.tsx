/**
 * Sheet with the options of a registration selector: lists them, marks the selected one and
 * closes on choose or on "Cerrar". Styled with design system tokens and Button.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, makeStyles, Text, useTheme } from '../../../../design-system';
import { AUTH_TEXTS } from '../auth-texts';

export type SelectOption<T extends string | number> = {
  readonly value: T;
  readonly label: string;
};

export type SelectOptionsSheetProps<T extends string | number> = {
  readonly visible: boolean;
  readonly title: string;
  readonly value: T | null;
  readonly options: readonly SelectOption<T>[];
  readonly onSelect: (value: T) => void;
  readonly onClose: () => void;
};

const useStyles = makeStyles((t) => ({
  modal: {
    flex: 1,
    paddingTop: t.space['8'],
    paddingHorizontal: t.space['4'],
    gap: t.space['4'],
    backgroundColor: t.color.bg.canvas,
  },
  list: {
    flex: 1,
  },
  option: {
    minHeight: t.touchMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.space['2'],
    paddingVertical: t.space['3'],
  },
  optionLabel: {
    flex: 1,
  },
}));

export const SelectOptionsSheet = <T extends string | number>({
  visible,
  title,
  value,
  options,
  onSelect,
  onClose,
}: SelectOptionsSheetProps<T>): ReactElement => {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.modal, { paddingBottom: insets.bottom + theme.space['6'] }]}>
        <Text variant="titleMd" align="center" accessibilityRole="header">
          {title}
        </Text>
        <FlatList
          data={options}
          keyExtractor={(option) => String(option.value)}
          style={styles.list}
          renderItem={({ item }) => {
            const isSelected = item.value === value;
            return (
              <Pressable
                onPress={() => {
                  onSelect(item.value);
                  onClose();
                }}
                style={styles.option}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: isSelected }}
              >
                <Text variant="body" style={styles.optionLabel}>
                  {item.label}
                </Text>
                {isSelected ? <Icon name="check" size="md" tone="brand" /> : null}
              </Pressable>
            );
          }}
        />
        <Button
          label={AUTH_TEXTS.close}
          variant="primary"
          fullWidth
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={AUTH_TEXTS.closeNamed(title)}
        />
      </View>
    </Modal>
  );
};

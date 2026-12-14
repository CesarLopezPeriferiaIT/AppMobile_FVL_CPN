/**
 * Interactive accessible Calendar DatePicker field using React Native Paper
 * and AP_Design_System_v2 tokens (zero native module rebuild required).
 * Supports month/year navigation, quick year selection, and optional future-date blocking.
 * Paper keeps the outlined input and the dialog (no DS equivalent); everything
 * else renders design system components styled with theme tokens.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Dialog, Portal, TextInput } from 'react-native-paper';

import {
  Button,
  ErrorText,
  IconButton,
  Text,
  makeStyles,
  useFieldEvents,
  useTheme,
} from '../../design-system';

const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const WEEKDAYS_ES = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'] as const;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type DatePickerFieldProps = {
  readonly label: string;
  readonly value: string;
  readonly placeholder?: string;
  readonly helperText?: string;
  readonly errorText?: string;
  readonly disabled?: boolean;
  readonly disallowFuture?: boolean;
  readonly accessibilityLabel?: string;
  readonly onChange: (isoDate: string) => void;
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

const toIsoDate = (year: number, monthIndex: number, day: number): string =>
  `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;

const parseInitialView = (
  value: string,
  today: Date,
): { readonly year: number; readonly month: number } => {
  if (ISO_DATE_RE.test(value)) {
    const [y, m] = value.split('-').map(Number);
    if (y && m && m >= 1 && m <= 12) {
      return { year: y, month: m - 1 };
    }
  }
  return { year: today.getFullYear(), month: today.getMonth() };
};

const useStyles = makeStyles((t) => ({
  root: {
    gap: t.space['1'],
  },
  inputOutline: {
    borderRadius: t.component.field.radius,
  },
  dialog: {
    backgroundColor: t.color.bg.surface,
    borderRadius: t.component.modal.radius,
  },
  dialogTitle: {
    ...t.text.bodyStrong,
    color: t.color.text.primary,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: t.space['2'],
  },
  monthYearButton: {
    minHeight: t.touchMin,
    justifyContent: 'center',
    paddingHorizontal: t.space['2'],
    paddingVertical: t.space['1'],
    borderRadius: t.radius.sm,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: t.space['1'],
  },
  weekdayLabel: {
    width: '14.28%',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    height: t.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.full,
  },
  selectedCell: {
    backgroundColor: t.color.bg.brand,
  },
  disabledCell: {
    opacity: t.opacity.disabled,
  },
  yearList: {
    // [NO DEFINIDO EN DS] alto máximo de la lista de años (240): seis pasos de space 10.
    maxHeight: t.space['10'] * 6,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.space['1'],
  },
  yearCell: {
    width: '30%',
    height: t.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.sm,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.color.border.subtle,
  },
}));

export function DatePickerField({
  label,
  value,
  placeholder = 'AAAA-MM-DD',
  helperText,
  errorText,
  disabled = false,
  disallowFuture = false,
  accessibilityLabel,
  onChange,
}: DatePickerFieldProps): ReactElement {
  const theme = useTheme();
  const styles = useStyles();
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(
    () => toIsoDate(today.getFullYear(), today.getMonth(), today.getDate()),
    [today],
  );

  const events = useFieldEvents();
  const [visible, setVisible] = useState(false);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [viewYear, setViewYear] = useState(() => parseInitialView(value, today).year);
  const [viewMonth, setViewMonth] = useState(() => parseInitialView(value, today).month);

  const openCalendar = (): void => {
    if (disabled) {
      return;
    }
    const init = parseInitialView(value, today);
    setViewYear(init.year);
    setViewMonth(init.month);
    setShowYearPicker(false);
    setVisible(true);
    events.focus({ label, hint: errorText ? null : helperText, format: placeholder });
    events.error(label, errorText);
  };

  const daysGrid = useMemo(() => {
    const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1));
    // Convertimos domingo=0..sábado=6 a lunes=0..domingo=6.
    const leadingBlanks = (firstDay.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: (number | null)[] = Array.from({ length: leadingBlanks }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(day);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const yearOptions = useMemo(() => {
    const maxYear = disallowFuture ? today.getFullYear() : today.getFullYear() + 2;
    const minYear = today.getFullYear() - 70;
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) {
      list.push(y);
    }
    return list;
  }, [disallowFuture, today]);

  const prevMonth = (): void => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = (): void => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <View style={styles.root}>
      <Pressable
        onPress={openCalendar}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint="Abre el calendario para seleccionar una fecha"
      >
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            label={label}
            value={value}
            placeholder={placeholder}
            editable={false}
            disabled={disabled}
            error={Boolean(errorText)}
            outlineColor={theme.component.field.border.default}
            activeOutlineColor={theme.component.field.border.focus}
            textColor={theme.color.text.primary}
            outlineStyle={styles.inputOutline}
            right={
              <TextInput.Icon
                icon={({ size, color }) => (
                  <MaterialCommunityIcons name="calendar" size={size} color={color} />
                )}
              />
            }
          />
        </View>
      </Pressable>

      {helperText ? (
        <Text variant="caption" tone="secondary">
          {helperText}
        </Text>
      ) : null}
      {errorText ? <ErrorText message={errorText} /> : null}

      <Portal>
        <Dialog visible={visible} onDismiss={() => setVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>{label}</Dialog.Title>
          <Dialog.Content>
            <View style={styles.headerRow}>
              <IconButton
                icon="back"
                onPress={prevMonth}
                accessibilityLabel="Mes anterior"
                disabled={showYearPicker}
              />
              <Pressable
                onPress={() => setShowYearPicker((prev) => !prev)}
                style={styles.monthYearButton}
                accessibilityRole="button"
                accessibilityLabel="Cambiar año"
              >
                <Text variant="bodyStrong" tone="brand">
                  {MONTHS_ES[viewMonth]} {viewYear} {showYearPicker ? '▲' : '▼'}
                </Text>
              </Pressable>
              <IconButton
                icon="chevronRight"
                onPress={nextMonth}
                accessibilityLabel="Mes siguiente"
                disabled={showYearPicker}
              />
            </View>

            {showYearPicker ? (
              <ScrollView style={styles.yearList} contentContainerStyle={styles.yearGrid}>
                {yearOptions.map((y) => {
                  const isCurrent = y === viewYear;
                  return (
                    <Pressable
                      key={y}
                      onPress={() => {
                        setViewYear(y);
                        setShowYearPicker(false);
                      }}
                      style={[styles.yearCell, isCurrent && styles.selectedCell]}
                      accessibilityRole="button"
                      accessibilityLabel={`Año ${y}`}
                    >
                      <Text variant="label" tone={isCurrent ? 'onBrand' : 'primary'}>
                        {y}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <>
                <View style={styles.weekRow}>
                  {WEEKDAYS_ES.map((d) => (
                    <Text
                      key={d}
                      variant="captionStrong"
                      tone="secondary"
                      align="center"
                      style={styles.weekdayLabel}
                    >
                      {d}
                    </Text>
                  ))}
                </View>

                <View style={styles.daysGrid}>
                  {daysGrid.map((day, idx) => {
                    if (day === null) {
                      return <View key={`blank-${idx}`} style={styles.dayCell} />;
                    }
                    const iso = toIsoDate(viewYear, viewMonth, day);
                    const isSelected = iso === value;
                    const isFutureBlocked = disallowFuture && iso > todayIso;

                    return (
                      <Pressable
                        key={iso}
                        disabled={isFutureBlocked}
                        onPress={() => {
                          onChange(iso);
                          events.select(label, iso);
                          setVisible(false);
                        }}
                        style={[
                          styles.dayCell,
                          isSelected && styles.selectedCell,
                          isFutureBlocked && styles.disabledCell,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Fecha ${iso}`}
                      >
                        <Text
                          variant={isSelected ? 'label' : 'small'}
                          tone={isSelected ? 'onBrand' : isFutureBlocked ? 'secondary' : 'primary'}
                        >
                          {day}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            {value ? (
              <Button
                label="Limpiar"
                variant="ghost"
                onPress={() => {
                  onChange('');
                  setVisible(false);
                }}
              />
            ) : null}
            <Button label="Cerrar" variant="ghost" onPress={() => setVisible(false)} />
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

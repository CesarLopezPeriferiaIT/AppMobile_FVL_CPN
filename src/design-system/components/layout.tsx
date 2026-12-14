/**
 * Layout and structure of the DS: Screen (canvas, safe areas, 20 px gutters),
 * Stack (token gaps), ScreenIntro (kicker + title + description), SectionHeader,
 * ContextBar, StepProgress, EmptyState, Disclosure and Divider.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import { useState, type ReactElement, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import type { Theme } from '../theme/theme';
import { makeStyles, useTheme } from '../theme/theme-provider';
import { Button, TextButton, focusRingStyle, useFocusRing } from './button';
import { Icon, Text, type IconName } from './text';

export type SpaceToken = keyof Theme['space'];

const useLayoutStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.color.bg.canvas },
  content: {
    paddingHorizontal: t.space['5'],
    paddingTop: t.space['5'],
    paddingBottom: t.space['6'],
    gap: t.space['4'],
  },
  fill: { flexGrow: 1 },
  intro: { gap: t.space['2'] },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.space['3'],
  },
  context: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: t.space['2'],
    paddingHorizontal: t.space['3'],
    paddingVertical: t.space['3'],
    borderRadius: t.radius.md,
    backgroundColor: t.color.bg.muted,
  },
  steps: { gap: t.space['2'] },
  stepsLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: t.space['2'],
    flexWrap: 'wrap',
  },
  bars: { flexDirection: 'row', gap: t.space['1'] },
  bar: { flex: 1, height: t.size.progressBar, borderRadius: t.radius.full },
  empty: {
    alignItems: 'center',
    gap: t.space['3'],
    paddingVertical: t.space['10'],
    paddingHorizontal: t.space['3'],
  },
  disclosure: {
    borderRadius: t.radius.md,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.color.border.subtle,
    backgroundColor: t.color.bg.surface,
  },
  disclosureHead: {
    minHeight: t.touchMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['2'],
    paddingHorizontal: t.space['4'],
  },
  disclosureBody: {
    paddingHorizontal: t.space['4'],
    paddingBottom: t.space['4'],
    gap: t.space['2'],
  },
  divider: {
    height: t.borderWidth.hairline,
    backgroundColor: t.color.border.subtle,
    alignSelf: 'stretch',
  },
  focus: focusRingStyle(t),
}));

export type ScreenProps = {
  readonly children: ReactNode;
  readonly scroll?: boolean;
  readonly edges?: readonly Edge[];
  readonly header?: ReactNode;
  readonly footer?: ReactNode;
  readonly contentStyle?: StyleProp<ViewStyle>;
};

export const Screen = ({
  children,
  scroll = true,
  edges = ['top', 'bottom', 'left', 'right'],
  header,
  footer,
  contentStyle,
}: ScreenProps): ReactElement => {
  const styles = useLayoutStyles();
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      {header}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
};

export type StackProps = {
  readonly children: ReactNode;
  readonly gap?: SpaceToken;
  readonly direction?: 'column' | 'row';
  readonly align?: ViewStyle['alignItems'];
  readonly justify?: ViewStyle['justifyContent'];
  readonly wrap?: boolean;
  readonly padding?: SpaceToken;
  readonly flex?: boolean;
  readonly style?: StyleProp<ViewStyle>;
};

export const Stack = ({
  children,
  gap = '3',
  direction = 'column',
  align,
  justify,
  wrap,
  padding,
  flex,
  style,
}: StackProps): ReactElement => {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: direction,
          gap: theme.space[gap],
          alignItems: align,
          justifyContent: justify,
          flexWrap: wrap ? 'wrap' : 'nowrap',
          padding: padding ? theme.space[padding] : undefined,
          flex: flex ? 1 : undefined,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

export type ScreenIntroProps = {
  readonly kicker?: string;
  readonly title: string;
  readonly description?: string;
};

export const ScreenIntro = ({ kicker, title, description }: ScreenIntroProps) => {
  const styles = useLayoutStyles();
  return (
    <View style={styles.intro}>
      {kicker ? (
        <Text variant="kicker" tone="secondary">
          {kicker}
        </Text>
      ) : null}
      <Text variant="title">{title}</Text>
      {description ? (
        <Text variant="body" tone="secondary">
          {description}
        </Text>
      ) : null}
    </View>
  );
};

export type SectionHeaderProps = {
  readonly title: string;
  readonly action?: { readonly label: string; readonly onPress: () => void };
};

export const SectionHeader = ({ title, action }: SectionHeaderProps) => {
  const styles = useLayoutStyles();
  return (
    <View style={styles.section}>
      <Text variant="bodyStrong" accessibilityRole="header">
        {title}
      </Text>
      {action ? <TextButton label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
};

export const ContextBar = ({
  title,
  detail,
}: {
  readonly title: string;
  readonly detail?: string;
}) => {
  const styles = useLayoutStyles();
  return (
    <View style={styles.context} accessible accessibilityRole="summary">
      <Text variant="label">{title}</Text>
      {detail ? (
        <Text variant="caption" tone="secondary">
          {detail}
        </Text>
      ) : null}
    </View>
  );
};

export type StepProgressProps = {
  readonly current: number;
  readonly total: number;
  readonly label?: string;
};

export const StepProgress = ({ current, total, label }: StepProgressProps) => {
  const theme = useTheme();
  const styles = useLayoutStyles();
  return (
    <View
      style={styles.steps}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        label ? `${label}. Paso ${current} de ${total}` : `Paso ${current} de ${total}`
      }
      accessibilityValue={{ min: 1, max: total, now: current }}
    >
      <View style={styles.stepsLabel}>
        {label ? (
          <Text variant="kicker" tone="secondary">
            {label}
          </Text>
        ) : null}
        <Text variant="caption" tone="secondary">
          {`Paso ${current} de ${total}`}
        </Text>
      </View>
      <View style={styles.bars}>
        {Array.from({ length: total }, (_, index) => (
          <View
            key={index}
            style={[
              styles.bar,
              {
                backgroundColor:
                  index < current
                    ? theme.component.progress.done
                    : theme.component.progress.pending,
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
};

export type EmptyStateProps = {
  readonly icon?: IconName;
  readonly title: string;
  readonly description?: string;
  readonly action?: { readonly label: string; readonly onPress: () => void };
};

export const EmptyState = ({ icon = 'folder', title, description, action }: EmptyStateProps) => {
  const styles = useLayoutStyles();
  return (
    <View style={styles.empty}>
      <Icon name={icon} size="xl" tone="muted" />
      <Text variant="titleSm" align="center">
        {title}
      </Text>
      {description ? (
        <Text variant="small" tone="secondary" align="center">
          {description}
        </Text>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
};

export type DisclosureProps = {
  readonly title: string;
  readonly children: ReactNode;
  readonly initiallyOpen?: boolean;
};

export const Disclosure = ({ title, children, initiallyOpen = false }: DisclosureProps) => {
  const styles = useLayoutStyles();
  const [open, setOpen] = useState(initiallyOpen);
  const { focused, focusHandlers } = useFocusRing();
  return (
    <View style={styles.disclosure}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        {...focusHandlers}
        style={[styles.disclosureHead, focused ? styles.focus : null]}
      >
        <Icon name={open ? 'chevronDown' : 'chevronRight'} tone="brand" />
        <Text variant="bodyStrong">{title}</Text>
      </Pressable>
      {open ? <View style={styles.disclosureBody}>{children}</View> : null}
    </View>
  );
};

export const Divider = () => {
  const styles = useLayoutStyles();
  return <View style={styles.divider} importantForAccessibility="no" />;
};

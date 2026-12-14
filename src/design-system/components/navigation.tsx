/**
 * Navigation of the DS: AppHeader (back with chevron on iOS, arrow on Android),
 * BottomNav (iOS: underlined active label; Android: selection indicator) and
 * Tabs (protocol tabs with an underline on the active tab).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { ReactElement, ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '../theme/theme-provider';
import { IconButton, focusRingStyle, useFocusRing } from './button';
import { Icon, Text, type IconName } from './text';

const useNavStyles = makeStyles((t) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['3'],
    paddingHorizontal: t.space['4'],
    paddingVertical: t.space['2'],
    backgroundColor: t.color.bg.surface,
    borderBottomWidth: t.borderWidth.hairline,
    borderBottomColor: t.color.border.subtle,
  },
  headerTitle: { flex: 1 },
  nav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: t.space['2'],
    paddingTop: t.space['2'],
    backgroundColor: t.component.bottomNav.bg,
    borderTopWidth: t.platform === 'ios' ? t.borderWidth.hairline : 0,
    borderTopColor: t.color.border.subtle,
  },
  navItem: {
    flex: 1,
    minHeight: t.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.space['1'],
    paddingVertical: t.space['1'],
  },
  indicator: {
    paddingHorizontal: t.space['4'],
    paddingVertical: t.space['1'],
    borderRadius: t.radius.xl,
  },
  indicatorActive: { backgroundColor: t.component.bottomNav.indicator },
  activeLabelIos: { textDecorationLine: 'underline' },
  tabs: { flexDirection: 'row', gap: t.space['1'] },
  tab: {
    flex: 1,
    minHeight: t.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: t.borderWidth.thick,
    borderBottomColor: t.color.border.subtle,
    paddingHorizontal: t.space['1'],
  },
  tabActive: { borderBottomColor: t.color.border.brand },
  focus: focusRingStyle(t),
}));

export type AppHeaderProps = {
  readonly title: string;
  readonly onBack?: () => void;
  readonly backLabel?: string;
  readonly right?: ReactNode;
};

export const AppHeader = ({ title, onBack, backLabel = 'Volver', right }: AppHeaderProps) => {
  const theme = useTheme();
  const styles = useNavStyles();
  return (
    <View style={styles.header}>
      {onBack ? (
        <IconButton
          icon={theme.platform === 'ios' ? 'back' : 'backAndroid'}
          accessibilityLabel={backLabel}
          onPress={onBack}
        />
      ) : null}
      <Text
        variant="bodyStrong"
        style={styles.headerTitle}
        accessibilityRole="header"
        numberOfLines={2}
      >
        {title}
      </Text>
      {right}
    </View>
  );
};

export type NavItem<K extends string> = {
  readonly key: K;
  readonly label: string;
  readonly icon: IconName;
};

export type BottomNavProps<K extends string> = {
  readonly items: readonly NavItem<K>[];
  readonly active: K;
  readonly onChange: (key: K) => void;
};

const NavButton = ({
  label,
  icon,
  active,
  onPress,
}: {
  readonly label: string;
  readonly icon: IconName;
  readonly active: boolean;
  readonly onPress: () => void;
}) => {
  const theme = useTheme();
  const styles = useNavStyles();
  const { focused, focusHandlers } = useFocusRing();
  const fg = active ? theme.component.bottomNav.fg.active : theme.component.bottomNav.fg.default;
  const android = theme.platform === 'android';
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      {...focusHandlers}
      style={[styles.navItem, focused ? styles.focus : null]}
    >
      <View style={[styles.indicator, android && active ? styles.indicatorActive : null]}>
        <Icon name={icon} size="md" color={fg} />
      </View>
      <Text
        variant={active ? 'captionStrong' : 'caption'}
        style={[{ color: fg }, !android && active ? styles.activeLabelIos : null]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
};

export const BottomNav = <K extends string>({
  items,
  active,
  onChange,
}: BottomNavProps<K>): ReactElement => {
  const styles = useNavStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.nav, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {items.map((item) => (
        <NavButton
          key={item.key}
          label={item.label}
          icon={item.icon}
          active={item.key === active}
          onPress={() => onChange(item.key)}
        />
      ))}
    </View>
  );
};

export type TabsProps<K extends string> = {
  readonly items: readonly { readonly key: K; readonly label: string }[];
  readonly active: K;
  readonly onChange: (key: K) => void;
};

const Tab = ({
  label,
  active,
  onPress,
}: {
  readonly label: string;
  readonly active: boolean;
  readonly onPress: () => void;
}) => {
  const styles = useNavStyles();
  const { focused, focusHandlers } = useFocusRing();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      {...focusHandlers}
      style={[styles.tab, active ? styles.tabActive : null, focused ? styles.focus : null]}
    >
      <Text variant="label" tone={active ? 'brand' : 'secondary'} align="center">
        {label}
      </Text>
    </Pressable>
  );
};

export const Tabs = <K extends string>({ items, active, onChange }: TabsProps<K>): ReactElement => {
  const styles = useNavStyles();
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {items.map((item) => (
        <Tab
          key={item.key}
          label={item.label}
          active={item.key === active}
          onPress={() => onChange(item.key)}
        />
      ))}
    </View>
  );
};

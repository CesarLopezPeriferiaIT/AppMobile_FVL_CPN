/**
 * Surfaces of the DS: Card (base, optionally pressable), QuickCard (shortcut,
 * with the emergency variant), ListCard (visit or patient row with avatar and
 * status), HeroCard (brand highlight) and Avatar (initials).
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { ReactElement, ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles, useTheme } from '../theme/theme-provider';
import { focusRingStyle, useFocusRing } from './button';
import { Pill, type StatusTone } from './status';
import { Icon, Text, type IconName } from './text';

const useCardStyles = makeStyles((t) => ({
  card: {
    padding: t.component.card.padding,
    borderRadius: t.component.card.radius,
    borderWidth: t.borderWidth.hairline,
    borderColor: t.component.card.border,
    backgroundColor: t.component.card.bg,
    gap: t.space['3'],
    alignSelf: 'stretch',
    ...t.elevation.card,
  },
  emergency: {
    borderColor: t.component.card.emergency.border,
    backgroundColor: t.component.card.emergency.bg,
  },
  pressed: { borderColor: t.color.border.strong },
  focus: focusRingStyle(t),
  quick: { minHeight: t.size.quickCardMin, flexGrow: 1, flexBasis: 0, gap: t.space['3'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space['3'] },
  rowText: { flex: 1 },
  meta: {
    borderTopWidth: t.borderWidth.hairline,
    borderTopColor: t.color.border.subtle,
    paddingTop: t.space['3'],
  },
  hero: {
    padding: t.space['5'],
    borderRadius: t.radius.lg,
    backgroundColor: t.color.bg.brand,
    gap: t.space['2'],
    overflow: 'hidden',
    alignSelf: 'stretch',
  },
  heroIcon: {
    position: 'absolute',
    right: t.space['4'],
    top: t.space['4'],
    opacity: t.opacity.decorative,
  },
  avatar: {
    width: t.size.avatar,
    height: t.size.avatar,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.color.bg.muted,
  },
}));

export type CardProps = {
  readonly children: ReactNode;
  readonly variant?: 'default' | 'emergency';
  readonly onPress?: () => void;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly style?: StyleProp<ViewStyle>;
};

export const Card = ({
  children,
  variant = 'default',
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
}: CardProps): ReactElement => {
  const styles = useCardStyles();
  const { focused, focusHandlers } = useFocusRing();
  const base = [styles.card, variant === 'emergency' ? styles.emergency : null];
  if (!onPress) {
    return <View style={[...base, style]}>{children}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      {...focusHandlers}
      style={({ pressed }) => [
        ...base,
        pressed ? styles.pressed : null,
        focused ? styles.focus : null,
        style,
      ]}
    >
      {children}
    </Pressable>
  );
};

export type QuickCardProps = {
  readonly icon: IconName;
  readonly title: string;
  readonly subtitle?: string;
  readonly emergency?: boolean;
  readonly onPress: () => void;
};

export const QuickCard = ({
  icon,
  title,
  subtitle,
  emergency = false,
  onPress,
}: QuickCardProps) => {
  const theme = useTheme();
  const styles = useCardStyles();
  const fg = emergency ? theme.component.card.emergency.fg : theme.color.text.primary;
  return (
    <Card
      variant={emergency ? 'emergency' : 'default'}
      onPress={onPress}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={styles.quick}
    >
      <Icon name={icon} size="md" color={emergency ? fg : theme.color.text.brand} />
      <View>
        <Text variant="label" style={{ color: fg }}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            variant="caption"
            tone={emergency ? undefined : 'secondary'}
            style={emergency ? { color: fg } : null}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Card>
  );
};

export const Avatar = ({
  initials,
  label,
}: {
  readonly initials: string;
  readonly label?: string;
}) => {
  const styles = useCardStyles();
  return (
    <View
      style={styles.avatar}
      accessible={Boolean(label)}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      <Text variant="captionStrong" tone="secondary">
        {initials}
      </Text>
    </View>
  );
};

export type ListCardProps = {
  readonly title: string;
  readonly subtitle?: string;
  readonly initials?: string;
  readonly status?: { readonly tone: StatusTone; readonly label: string };
  readonly meta?: ReactNode;
  readonly onPress?: () => void;
};

export const ListCard = ({ title, subtitle, initials, status, meta, onPress }: ListCardProps) => {
  const styles = useCardStyles();
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={[title, subtitle, status?.label].filter(Boolean).join('. ')}
    >
      <View style={styles.row}>
        {initials ? <Avatar initials={initials} /> : null}
        <View style={styles.rowText}>
          <Text variant="bodyStrong">{title}</Text>
          {subtitle ? (
            <Text variant="caption" tone="secondary">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {status ? <Pill tone={status.tone} label={status.label} /> : null}
      </View>
      {meta ? <View style={styles.meta}>{meta}</View> : null}
    </Card>
  );
};

export type HeroCardProps = {
  readonly kicker?: string;
  readonly title: string;
  readonly body?: string;
  readonly icon?: IconName;
  readonly children?: ReactNode;
};

export const HeroCard = ({ kicker, title, body, icon, children }: HeroCardProps) => {
  const styles = useCardStyles();
  return (
    <View style={styles.hero}>
      {icon ? (
        <View style={styles.heroIcon}>
          <Icon name={icon} size="xl" tone="onBrandMuted" />
        </View>
      ) : null}
      {kicker ? (
        <Text variant="kicker" tone="onBrandMuted">
          {kicker}
        </Text>
      ) : null}
      <Text variant="titleMd" tone="onBrand">
        {title}
      </Text>
      {body ? (
        <Text variant="body" tone="onBrandMuted">
          {body}
        </Text>
      ) : null}
      {children}
    </View>
  );
};

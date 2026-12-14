/**
 * Status and feedback of the DS: Pill (status badge), Count, Notice, OfflineBar
 * and ProtocolBanner. Rule of the DS: icon + text + color, the state never
 * depends on color alone.
 *
 * @author Arquitectura Software FVL
 * @version 1.0.0
 */

import type { ReactElement, ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles, useTheme } from '../theme/theme-provider';
import { Icon, Text, type IconName } from './text';

export type StatusTone = 'critical' | 'warning' | 'success' | 'info' | 'neutral';

const TONE_ICON: Record<StatusTone, IconName> = {
  critical: 'shield',
  warning: 'warning',
  success: 'check',
  info: 'info',
  neutral: 'info',
};

const useStatusStyles = makeStyles((t) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.space['1'],
    paddingHorizontal: t.space['3'],
    paddingVertical: t.space['1'],
    borderRadius: t.radius.full,
  },
  count: {
    minWidth: t.space['6'],
    minHeight: t.space['6'],
    paddingHorizontal: t.space['1'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.sm,
    backgroundColor: t.color.bg.muted,
  },
  notice: {
    flexDirection: 'row',
    gap: t.space['2'],
    padding: t.component.notice.padding,
    borderRadius: t.component.notice.radius,
    alignSelf: 'stretch',
  },
  noticeBody: { flex: 1, gap: t.space['1'] },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space['2'],
    paddingHorizontal: t.space['3'],
    paddingVertical: t.space['3'],
    borderRadius: t.radius.md,
    backgroundColor: t.color.bg.subtle,
  },
  offlineText: { flex: 1 },
  banner: {
    gap: t.space['2'],
    padding: t.space['5'],
    borderRadius: t.radius.lg,
    backgroundColor: t.color.bg.criticalStrong,
  },
  bannerPill: { backgroundColor: t.color.bg.onBrandSubtle },
}));

export type PillProps = {
  readonly tone: StatusTone;
  readonly label: string;
  readonly showIcon?: boolean;
  readonly accessibilityHint?: string;
};

export const Pill = ({ tone, label, showIcon = true, accessibilityHint }: PillProps) => {
  const theme = useTheme();
  const styles = useStatusStyles();
  const palette = theme.color.status[tone];
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={[styles.pill, { backgroundColor: palette.bg }]}
    >
      {showIcon ? <Icon name={TONE_ICON[tone]} size="xs" color={palette.fg} /> : null}
      <Text variant="captionStrong" style={{ color: palette.fg }}>
        {label}
      </Text>
    </View>
  );
};

export const Count = ({ value, label }: { readonly value: number; readonly label: string }) => {
  const styles = useStatusStyles();
  return (
    <View
      style={styles.count}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${value} ${label}`}
    >
      <Text variant="captionStrong">{value}</Text>
    </View>
  );
};

export type NoticeTone = Exclude<StatusTone, 'neutral'>;

export type NoticeProps = {
  readonly tone?: NoticeTone;
  readonly title?: string;
  readonly message: ReactNode;
  readonly icon?: IconName;
  readonly children?: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
};

export const Notice = ({
  tone = 'info',
  title,
  message,
  icon,
  children,
  style,
}: NoticeProps): ReactElement => {
  const theme = useTheme();
  const styles = useStatusStyles();
  const palette = theme.color.status[tone];
  const urgent = tone === 'critical' || tone === 'warning';
  return (
    <View
      // Sin acciones internas se agrupa para que el lector anuncie título y mensaje juntos.
      accessible={!children}
      accessibilityRole={urgent ? 'alert' : 'summary'}
      accessibilityLiveRegion={urgent ? 'assertive' : 'polite'}
      style={[styles.notice, { backgroundColor: palette.bg }, style]}
    >
      <Icon name={icon ?? TONE_ICON[tone]} size="sm" color={palette.fg} />
      <View style={styles.noticeBody}>
        {title ? (
          <Text variant="bodyStrong" style={{ color: palette.fg }}>
            {title}
          </Text>
        ) : null}
        {typeof message === 'string' ? (
          <Text variant="body" style={{ color: palette.fg }}>
            {message}
          </Text>
        ) : (
          message
        )}
        {children}
      </View>
    </View>
  );
};

export const OfflineBar = ({ message }: { readonly message: string }): ReactElement => {
  const styles = useStatusStyles();
  return (
    <View style={styles.offline} accessibilityRole="summary" accessibilityLiveRegion="polite">
      <Icon name="offline" size="sm" tone="secondary" />
      <Text variant="small" tone="secondary" style={styles.offlineText}>
        {message}
      </Text>
    </View>
  );
};

export type ProtocolBannerProps = {
  readonly tag: string;
  readonly title: string;
  readonly body?: string;
  readonly children?: ReactNode;
};

export const ProtocolBanner = ({ tag, title, body, children }: ProtocolBannerProps) => {
  const theme = useTheme();
  const styles = useStatusStyles();
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={[styles.pill, styles.bannerPill]}>
        <Text variant="captionStrong" tone="onCritical" uppercase>
          {tag}
        </Text>
      </View>
      <Text variant="titleMd" tone="onCritical">
        {title}
      </Text>
      {body ? (
        <Text variant="body" style={{ color: theme.color.text.onCriticalMuted }}>
          {body}
        </Text>
      ) : null}
      {children}
    </View>
  );
};

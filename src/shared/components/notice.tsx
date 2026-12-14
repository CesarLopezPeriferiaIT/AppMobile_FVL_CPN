/**
 * Error message for forms and fields: a pale pink box with an alert icon, or
 * plain centered red text for screens whose design shows errors inline.
 * Screen readers announce it as soon as it appears. The box renders the design
 * system `Notice` and the inline variant the design system `Text`.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import type { ReactElement } from 'react';

import {
  Notice as DsNotice,
  Text,
  makeStyles,
  useTheme,
  type NoticeTone,
} from '../../design-system';

export type NoticeProps = {
  readonly message: string;
  readonly compact?: boolean;
  readonly inline?: boolean;
  /** Tono del DS para la caja; por defecto `critical` (mensaje de error). */
  readonly tone?: NoticeTone;
};

const useStyles = makeStyles((t) => ({
  compact: {
    paddingHorizontal: t.space['3'],
    paddingVertical: t.space['2'],
    borderRadius: t.radius.sm,
  },
}));

export const Notice = ({
  message,
  compact = false,
  inline = false,
  tone = 'critical',
}: NoticeProps): ReactElement => {
  const theme = useTheme();
  const styles = useStyles();

  if (inline) {
    return (
      <Text
        variant={compact ? 'small' : 'body'}
        tone="critical"
        align="center"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Text>
    );
  }

  return (
    <DsNotice
      tone={tone}
      style={compact ? styles.compact : null}
      message={
        compact ? (
          <Text variant="small" style={{ color: theme.color.status[tone].fg }}>
            {message}
          </Text>
        ) : (
          message
        )
      }
    />
  );
};

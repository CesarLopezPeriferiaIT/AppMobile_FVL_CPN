/**
 * Common layout of the PIN screens (creation and unlock): background, scroll,
 * app icon and title, with the screen content below. Also the inline message
 * both screens show under the boxes. Styled with design system tokens.
 *
 * @author Juan David Romero
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import { Stack } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, Text, useTheme } from '../../../../design-system';
import { AppIcon, PIN_ICON_SIZE } from './auth-branding';

type PinScreenLayoutProps = {
  readonly title: string;
  readonly topSpacing: number;
  readonly contentStyle?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
};

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.canvas,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: t.space['6'],
    gap: t.space['6'],
  },
  message: {
    alignSelf: 'stretch',
  },
}));

export const PinScreenLayout = ({
  title,
  topSpacing,
  contentStyle,
  children,
}: PinScreenLayoutProps): ReactElement => {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ statusBarStyle: 'dark' }} />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          contentStyle,
          {
            paddingTop: insets.top + topSpacing,
            paddingBottom: insets.bottom + theme.space['6'],
          },
        ]}
        bounces={false}
      >
        <AppIcon size={PIN_ICON_SIZE} />
        <Text variant="titleMd" align="center" accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
    </View>
  );
};

export const PinMessage = ({ message }: { readonly message: string }): ReactElement => {
  const styles = useStyles();
  return (
    <View style={styles.message}>
      <Text
        variant="body"
        tone="critical"
        align="center"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Text>
    </View>
  );
};

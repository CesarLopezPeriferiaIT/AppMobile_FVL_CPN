/**
 * Bottom bar for the voice guidance control. Screens wrap their form in
 * <VoiceGuidanceDock> and use <VoiceGuidanceScrollView> as its scroll area: the
 * bar stays hidden while the form is being filled and appears when the user
 * reaches the bottom of the form (or right away if the form fits on screen).
 * Without a dock the guided form keeps the control inline at its end.
 *
 * @author Arquitectura Software FVL
 * @version 1.1.0
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  ScrollView,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles } from '../../../design-system';
import { VoiceGuidanceControl } from './voice-guidance-control';
import { useVoiceGuidance } from './voice-guidance-provider';

/** Distance to the end (px) at which the bar appears. */
export const DOCK_SHOW_THRESHOLD = 24;
const DEFAULT_BAR_HEIGHT = 72;

export type ScrollMetrics = {
  readonly offsetY: number;
  readonly layoutHeight: number;
  readonly contentHeight: number;
};

/**
 * Whether the bar must be visible. Hysteresis: once shown, it hides only when the
 * user scrolls back up more than the bar's own height, so showing the bar (which
 * shrinks the scroll area) never makes it disappear again.
 */
export const dockVisibleFor = (
  metrics: ScrollMetrics,
  currentlyVisible: boolean,
  barHeight: number,
): boolean => {
  const distance = metrics.contentHeight - (metrics.layoutHeight + metrics.offsetY);
  if (distance <= DOCK_SHOW_THRESHOLD) {
    return true;
  }
  return currentlyVisible && distance <= DOCK_SHOW_THRESHOLD + barHeight;
};

type DockContextValue = {
  readonly register: () => () => void;
  readonly reportScroll: (metrics: ScrollMetrics) => void;
};

const VoiceGuidanceDockContext = createContext<DockContextValue | null>(null);

/**
 * Called by a guided form that wants its control docked. Returns true when a dock
 * exists (the form must then not render the control inline).
 */
export const useVoiceGuidanceDock = (show: boolean): boolean => {
  const dock = useContext(VoiceGuidanceDockContext);
  useEffect(() => (dock && show ? dock.register() : undefined), [dock, show]);
  return dock !== null;
};

const useStyles = makeStyles((t) => ({
  root: { flex: 1 },
  bar: {
    paddingHorizontal: t.space['5'],
    paddingTop: t.space['2'],
    borderTopWidth: t.borderWidth.hairline,
    borderTopColor: t.color.border.subtle,
    backgroundColor: t.color.bg.surface,
  },
}));

export type VoiceGuidanceDockProps = {
  readonly children: ReactNode;
  /** Bottom safe-area padding; false when the parent already applies it. */
  readonly safeArea?: boolean;
};

export const VoiceGuidanceDock = ({
  children,
  safeArea = true,
}: VoiceGuidanceDockProps): ReactElement => {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { screenReaderActive } = useVoiceGuidance();
  const [count, setCount] = useState(0);
  // Visible until a VoiceGuidanceScrollView reports that the end is not in view.
  const [atBottom, setAtBottom] = useState(true);
  const barHeight = useRef(DEFAULT_BAR_HEIGHT);

  const register = useCallback(() => {
    setCount((n) => n + 1);
    return () => setCount((n) => n - 1);
  }, []);
  const reportScroll = useCallback((metrics: ScrollMetrics) => {
    setAtBottom((visible) => dockVisibleFor(metrics, visible, barHeight.current));
  }, []);
  const value = useMemo<DockContextValue>(
    () => ({ register, reportScroll }),
    [register, reportScroll],
  );

  // With a screen reader the switch stays reachable at all times.
  const visible = count > 0 && (atBottom || screenReaderActive);
  return (
    <VoiceGuidanceDockContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {visible ? (
          <View
            testID="voice-guidance-dock"
            onLayout={(e: LayoutChangeEvent) => {
              barHeight.current = e.nativeEvent.layout.height;
            }}
            style={[styles.bar, { paddingBottom: (safeArea ? insets.bottom : 0) + 8 }]}
          >
            <VoiceGuidanceControl />
          </View>
        ) : null}
      </View>
    </VoiceGuidanceDockContext.Provider>
  );
};

/** ScrollView that tells the surrounding dock whether its end is in view. */
export const VoiceGuidanceScrollView = ({
  onScroll,
  onLayout,
  onContentSizeChange,
  ...props
}: ScrollViewProps): ReactElement => {
  const dock = useContext(VoiceGuidanceDockContext);
  const metrics = useRef<ScrollMetrics>({ offsetY: 0, layoutHeight: 0, contentHeight: 0 });

  const report = (next: Partial<ScrollMetrics>): void => {
    metrics.current = { ...metrics.current, ...next };
    if (dock && metrics.current.layoutHeight > 0) {
      dock.reportScroll(metrics.current);
    }
  };

  return (
    <ScrollView
      scrollEventThrottle={16}
      testID="voice-guidance-scroll"
      {...props}
      onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
        report({
          offsetY: contentOffset.y,
          layoutHeight: layoutMeasurement.height,
          contentHeight: contentSize.height,
        });
        onScroll?.(e);
      }}
      onLayout={(e: LayoutChangeEvent) => {
        report({ layoutHeight: e.nativeEvent.layout.height });
        onLayout?.(e);
      }}
      onContentSizeChange={(width: number, height: number) => {
        report({ contentHeight: height });
        onContentSizeChange?.(width, height);
      }}
    />
  );
};

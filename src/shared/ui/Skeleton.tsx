import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/shared/theme';

function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) {
          setReduceMotion(enabled);
        }
      })
      .catch(() => {
        // Default to standard muted animation if preference query fails.
      });

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setReduceMotion(enabled);
      },
    );

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}

function useSkeletonOpacity(): Animated.Value | number {
  const reduceMotion = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(0.65));

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(0.85);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.55,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();
    return () => {
      animation.stop();
    };
  }, [opacity, reduceMotion]);

  return reduceMotion ? 0.85 : opacity;
}

export interface SkeletonBlockProps {
  width?: DimensionValue;
  height: number;
  borderRadius?: number;
  tone?: 'default' | 'high';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SkeletonBlock({
  width = '100%',
  height,
  borderRadius,
  tone = 'default',
  style,
  testID,
}: SkeletonBlockProps) {
  const { colors, radii } = useTheme();
  const opacity = useSkeletonOpacity();

  return (
    <Animated.View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        {
          width,
          height,
          borderRadius: borderRadius ?? radii.sm,
          backgroundColor:
            tone === 'high' ? colors.surfaceContainerHigh : colors.surfaceContainer,
          opacity,
        },
        style,
      ]}
    />
  );
}

/** Alias for SkeletonBlock for concise call sites. */
export const Skeleton = SkeletonBlock;

export interface PresetSkeletonProps {
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Ported from Stitch s1: (a) Featured / Search Listing Card skeleton.
 */
export function ListingCardSkeleton({
  testID = 'skeleton-listing-card',
  accessibilityLabel = 'Loading listing',
  style,
}: PresetSkeletonProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        {
          borderRadius: radii.md,
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
        },
        style,
      ]}
    >
      <SkeletonBlock height={176} borderRadius={0} tone="default" />
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <SkeletonBlock width="75%" height={20} borderRadius={radii.sm} tone="high" />
        <SkeletonBlock width="50%" height={14} borderRadius={radii.sm} tone="default" />
        <SkeletonBlock width="33%" height={20} borderRadius={radii.sm} tone="high" />
        <SkeletonBlock width="66%" height={14} borderRadius={radii.sm} tone="default" />
        <SkeletonBlock
          width="100%"
          height={40}
          borderRadius={radii.full}
          tone="default"
          style={{ marginTop: spacing.xs }}
        />
      </View>
    </View>
  );
}

/**
 * Ported from Stitch s1: (b) Compact List Row skeleton (Leads / Approvals / Listings).
 */
export function CompactRowSkeleton({
  testID = 'skeleton-compact-row',
  accessibilityLabel = 'Loading item',
  style,
}: PresetSkeletonProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        styles.compactRow,
        {
          borderRadius: radii.md,
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          padding: spacing.lg,
          gap: spacing.md,
        },
        style,
      ]}
    >
      <SkeletonBlock width={64} height={64} borderRadius={radii.sm} tone="high" />
      <View style={[styles.flex1, { gap: spacing.sm }]}>
        <SkeletonBlock width="66%" height={16} borderRadius={radii.sm} tone="high" />
        <SkeletonBlock width="50%" height={12} borderRadius={radii.sm} tone="default" />
        <View style={[styles.tagRow, { gap: spacing.sm, paddingTop: spacing.xs }]}>
          <SkeletonBlock width={64} height={20} borderRadius={radii.full} tone="default" />
          <SkeletonBlock width={64} height={20} borderRadius={radii.full} tone="default" />
        </View>
      </View>
    </View>
  );
}

/**
 * Ported from Stitch s1: (c) Property Detail Top Section skeleton.
 */
export function PropertyDetailSkeleton({
  testID = 'skeleton-property-detail',
  accessibilityLabel = 'Loading property details',
  style,
}: PresetSkeletonProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        {
          borderRadius: radii.md,
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
        },
        style,
      ]}
    >
      <SkeletonBlock height={208} borderRadius={0} tone="default" />
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <SkeletonBlock width="75%" height={24} borderRadius={radii.sm} tone="high" />
        <SkeletonBlock width="33%" height={20} borderRadius={radii.sm} tone="high" />
        <View style={[styles.specsRow, { gap: spacing.sm, paddingTop: spacing.xs }]}>
          <View style={styles.flex1}>
            <SkeletonBlock height={48} borderRadius={radii.sm} tone="default" />
          </View>
          <View style={styles.flex1}>
            <SkeletonBlock height={48} borderRadius={radii.sm} tone="default" />
          </View>
          <View style={styles.flex1}>
            <SkeletonBlock height={48} borderRadius={radii.sm} tone="default" />
          </View>
        </View>
        <SkeletonBlock
          width="100%"
          height={14}
          borderRadius={radii.sm}
          tone="default"
          style={{ marginTop: spacing.xs }}
        />
        <SkeletonBlock width="83%" height={14} borderRadius={radii.sm} tone="default" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderWidth: 1,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex1: {
    flex: 1,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  specsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

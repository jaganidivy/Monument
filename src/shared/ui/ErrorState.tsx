import React, { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  retryLabel?: string;
  onRetry?: () => void;
  retryTestID?: string;
  icon?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Ported from Stitch s3: (a) Full-screen / list load error card with retry action.
 */
export function ErrorState({
  title = "Couldn't load listings",
  message = 'Check your connection and try again.',
  retryLabel = 'Retry',
  onRetry,
  retryTestID,
  icon,
  testID = 'error-state',
  style,
}: ErrorStateProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.errorCard,
        {
          borderRadius: radii.md,
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          padding: spacing.xl,
          gap: spacing.md,
        },
        style,
      ]}
    >
      {icon ? <View style={styles.iconSlot}>{icon}</View> : null}

      <View style={[styles.copyBlock, { gap: spacing.xs }]}>
        <AppText variant="headlineMd" color="onSurface">
          {title}
        </AppText>
        <AppText variant="bodyMd" color="onSurfaceVariant">
          {message}
        </AppText>
      </View>

      {onRetry ? (
        <Button
          testID={retryTestID ?? `${testID}-retry`}
          label={retryLabel}
          onPress={onRetry}
          variant="primary"
        />
      ) : null}
    </View>
  );
}

export type ErrorBannerTone = 'error' | 'neutral';

export interface ErrorBannerProps {
  message: string;
  tone?: ErrorBannerTone;
  icon?: ReactNode;
  dismissLabel?: string;
  onDismiss?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Ported from Stitch s3: (b) Non-blocking inline server rule alerts.
 */
export function ErrorBanner({
  message,
  tone = 'error',
  icon,
  dismissLabel = 'Dismiss',
  onDismiss,
  testID = 'error-banner',
  style,
}: ErrorBannerProps) {
  const { colors, radii, spacing } = useTheme();
  const isError = tone === 'error';

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          borderRadius: radii.md,
          backgroundColor: isError ? colors.errorContainer : colors.surfaceContainer,
          borderColor: colors.outlineVariant,
          paddingHorizontal: spacing.lg,
          paddingVertical: onDismiss ? spacing.xs : spacing.lg,
          gap: spacing.md,
        },
        style,
      ]}
    >
      <View style={[styles.bannerContent, { gap: spacing.md }]}>
        {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
        <AppText
          variant="bodySm"
          color={isError ? 'onErrorContainer' : 'onSurfaceVariant'}
          style={styles.flex1}
        >
          {message}
        </AppText>
      </View>

      {onDismiss ? (
        <Pressable
          testID={`${testID}-dismiss`}
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
          onPress={onDismiss}
          style={({ pressed }) => [
            styles.dismissButton,
            { paddingHorizontal: spacing.sm, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <AppText
            variant="labelMd"
            color={isError ? 'onErrorContainer' : 'onSurfaceVariant'}
          >
            {dismissLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export interface InlineFieldErrorProps {
  message?: string | null;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Compact inline validation message placed directly under a form field.
 */
export function InlineFieldError({
  message,
  testID = 'inline-field-error',
  style,
}: InlineFieldErrorProps) {
  if (!message || message.trim().length === 0) {
    return null;
  }

  return (
    <View testID={testID} style={style}>
      <AppText
        variant="labelMd"
        color="error"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </AppText>
    </View>
  );
}

export interface OfflineNoticeProps {
  message?: string;
  icon?: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Ported from Stitch s3: (c) Subtle offline / connection notice strip.
 */
export function OfflineNotice({
  message = 'You appear to be offline. Showing last loaded content.',
  icon,
  testID = 'offline-notice',
  style,
}: OfflineNoticeProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.offlineStrip,
        {
          borderRadius: radii.default,
          backgroundColor: colors.inverseSurface,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          gap: spacing.sm,
        },
        style,
      ]}
    >
      {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
      <AppText variant="bodySm" color="inverseOnSurface" style={styles.flex1}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  errorCard: {
    width: '100%',
    alignItems: 'flex-start',
    borderWidth: 1,
  },
  copyBlock: {
    width: '100%',
  },
  banner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  bannerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  dismissButton: {
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineStrip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex1: {
    flex: 1,
  },
});

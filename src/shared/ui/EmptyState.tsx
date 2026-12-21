import React, { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Button, type ButtonVariant } from './Button';

export interface EmptyStateProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: ButtonVariant;
  actionTestID?: string;
  icon?: ReactNode;
  plain?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Ported from Stitch s2: shared empty state card for search results,
 * saved homes, leads/inquiries, and approvals queue.
 */
export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  actionVariant = 'primary',
  actionTestID,
  icon,
  plain = false,
  testID = 'empty-state',
  style,
}: EmptyStateProps) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      testID={testID}
      accessibilityRole="text"
      style={[
        styles.container,
        plain
          ? {
              paddingVertical: spacing.xl,
              paddingHorizontal: spacing.xs,
              gap: spacing.md,
            }
          : {
              borderRadius: radii.md,
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
              borderWidth: 1,
              padding: spacing.pageMargin,
              gap: spacing.md,
            },
        style,
      ]}
    >
      {icon ? <View style={styles.iconSlot}>{icon}</View> : null}

      <View style={[styles.copyBlock, { gap: spacing.xs }]}>
        <AppText variant="headlineSm" color="onSurface">
          {title}
        </AppText>
        <AppText variant="bodySm" color="onSurfaceVariant">
          {message}
        </AppText>
      </View>

      {actionLabel && onAction ? (
        <Button
          testID={actionTestID ?? `${testID}-action`}
          label={actionLabel}
          onPress={onAction}
          variant={actionVariant}
          size="sm"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
    width: '100%',
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBlock: {
    width: '100%',
  },
});

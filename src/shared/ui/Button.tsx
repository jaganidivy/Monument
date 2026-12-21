import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'ghost';
export type ButtonSize = 'md' | 'sm';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  leadingIcon,
  trailingIcon,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: ButtonProps) {
  const { colors, radii, spacing } = useTheme();
  const isDisabled = disabled || loading;

  const palette = (() => {
    switch (variant) {
      case 'secondary':
        return {
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderWidth: 1,
          textColor: 'onSurface' as const,
          indicatorColor: colors.onSurface,
        };
      case 'tonal':
        return {
          backgroundColor: colors.secondaryContainer,
          borderColor: 'transparent',
          borderWidth: 0,
          textColor: 'onSecondaryContainer' as const,
          indicatorColor: colors.onSecondaryContainer,
        };
      case 'ghost':
        return {
          backgroundColor: 'transparent',
          borderColor: 'transparent',
          borderWidth: 0,
          textColor: 'onSurfaceVariant' as const,
          indicatorColor: colors.onSurfaceVariant,
        };
      case 'primary':
      default:
        return {
          backgroundColor: colors.primary,
          borderColor: colors.primary,
          borderWidth: 1,
          textColor: 'onPrimary' as const,
          indicatorColor: colors.onPrimary,
        };
    }
  })();

  const horizontalPadding = size === 'sm' ? spacing.lg : spacing.xl;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: 48,
          minWidth: 48,
          borderRadius: radii.full,
          paddingHorizontal: horizontalPadding,
          paddingVertical: spacing.md,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderWidth: palette.borderWidth,
          gap: spacing.sm,
          opacity: isDisabled ? 0.5 : pressed ? 0.82 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.indicatorColor} />
      ) : (
        <>
          {leadingIcon ? <View style={styles.iconSlot}>{leadingIcon}</View> : null}
          <AppText
            variant={size === 'sm' ? 'labelMd' : 'labelLg'}
            color={palette.textColor}
            align="center"
            numberOfLines={1}
          >
            {label}
          </AppText>
          {trailingIcon ? <View style={styles.iconSlot}>{trailingIcon}</View> : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    width: '100%',
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

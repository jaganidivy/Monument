import React, { useState, type ReactNode } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputFocusEvent,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';

export interface InputFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  leadingAdornment?: ReactNode;
  trailingAdornment?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export function InputField({
  label,
  error,
  helperText,
  required = false,
  leadingAdornment,
  trailingAdornment,
  multiline = false,
  editable = true,
  containerStyle,
  inputStyle,
  onFocus,
  onBlur,
  accessibilityLabel,
  testID,
  ...rest
}: InputFieldProps) {
  const { colors, fonts, radii, spacing, typeScale } = useTheme();
  const [focused, setFocused] = useState(false);

  const hasError = Boolean(error && error.trim().length > 0);
  const borderColor = hasError
    ? colors.error
    : focused
      ? colors.primary
      : colors.outlineVariant;

  const handleFocus = (e: TextInputFocusEvent) => {
    setFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (e: TextInputFocusEvent) => {
    setFocused(false);
    onBlur?.(e);
  };

  const inputLabel = accessibilityLabel ?? label;

  return (
    <View style={[styles.wrapper, { gap: spacing.xs }, containerStyle]}>
      {label ? (
        <AppText variant="labelMd" color="onSurfaceVariant">
          {label}
          {required ? ' *' : ''}
        </AppText>
      ) : null}

      <View
        style={[
          styles.fieldContainer,
          {
            minHeight: multiline ? 112 : 48,
            borderRadius: radii.default,
            borderColor,
            backgroundColor: colors.surfaceContainerLow,
            paddingHorizontal: spacing.lg,
            paddingVertical: multiline ? spacing.md : 0,
            gap: spacing.sm,
            opacity: editable ? 1 : 0.6,
          },
          multiline && styles.multilineContainer,
        ]}
      >
        {leadingAdornment ? <View style={styles.adornment}>{leadingAdornment}</View> : null}

        <TextInput
          testID={testID}
          editable={editable}
          multiline={multiline}
          accessibilityLabel={inputLabel}
          accessibilityState={{ disabled: !editable }}
          placeholderTextColor={colors.onSurfaceVariant}
          cursorColor={colors.primary}
          selectionColor={colors.outline}
          onFocus={handleFocus}
          onBlur={handleBlur}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[
            styles.input,
            typeScale.bodyMd,
            {
              fontFamily: fonts.body,
              color: colors.onSurface,
              minHeight: multiline ? 88 : 46,
            },
            inputStyle,
          ]}
          {...rest}
        />

        {trailingAdornment ? <View style={styles.adornment}>{trailingAdornment}</View> : null}
      </View>

      {hasError ? (
        <AppText
          variant="labelMd"
          color="error"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="bodySm" color="onSurfaceVariant">
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  fieldContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  multilineContainer: {
    alignItems: 'flex-start',
  },
  input: {
    flex: 1,
    paddingVertical: 10,
  },
  adornment: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

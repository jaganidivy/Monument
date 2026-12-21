import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export type SignInGateReason = 'inquiry' | 'save' | 'custom';

export interface SignInGateProps {
  visible?: boolean;
  mode?: 'modal' | 'inline';
  reason?: SignInGateReason;
  title?: string;
  description?: string;
  footnote?: string;
  signInLabel?: string;
  createAccountLabel?: string;
  dismissLabel?: string;
  bottomInset?: number;
  onSignIn: () => void;
  onCreateAccount: () => void;
  onDismiss?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_TITLES: Record<SignInGateReason, string> = {
  inquiry: 'Sign in to send an inquiry',
  save: 'Sign in to save homes',
  custom: 'Sign in to continue',
};

const DEFAULT_DESCRIPTION =
  'Create a free demo account to save residences and send inquiries to verified agencies.';

const DEFAULT_FOOTNOTE =
  'Browsing published listings remains available without signing in.';

/**
 * Ported from Stitch s4: Sign-in required bottom sheet gate (or inline panel).
 */
export function SignInGate({
  visible = true,
  mode = 'modal',
  reason = 'inquiry',
  title,
  description = DEFAULT_DESCRIPTION,
  footnote = DEFAULT_FOOTNOTE,
  signInLabel = 'Sign in',
  createAccountLabel = 'Create account',
  dismissLabel = 'Keep browsing',
  bottomInset = 0,
  onSignIn,
  onCreateAccount,
  onDismiss,
  testID = 'sign-in-gate',
  style,
}: SignInGateProps) {
  const { colors, isDark, radii, spacing } = useTheme();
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
        // Keep default fade transition.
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

  const resolvedTitle = title ?? DEFAULT_TITLES[reason];

  const sheetContent = (
    <View
      testID={testID}
      accessibilityViewIsModal={mode === 'modal'}
      style={[
        mode === 'modal' ? styles.sheet : styles.inlineCard,
        {
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderTopLeftRadius: radii.xl,
          borderTopRightRadius: radii.xl,
          ...(mode === 'inline'
            ? {
                borderBottomLeftRadius: radii.xl,
                borderBottomRightRadius: radii.xl,
                borderWidth: 1,
                paddingTop: spacing.xl,
                paddingBottom: spacing.xl,
              }
            : {
                borderTopWidth: 1,
                paddingTop: spacing.lg,
                paddingBottom: spacing.section + bottomInset,
              }),
          paddingHorizontal: spacing.pageMargin,
          gap: spacing.lg,
        },
        style,
      ]}
    >
      {mode === 'modal' ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[
            styles.handle,
            {
              backgroundColor: colors.outlineVariant,
              borderRadius: radii.full,
            },
          ]}
        />
      ) : null}

      <View style={{ gap: spacing.xs }}>
        <AppText variant="headlineLg" color="onSurface" accessibilityRole="header">
          {resolvedTitle}
        </AppText>
        <AppText variant="bodyMd" color="onSurfaceVariant">
          {description}
        </AppText>
      </View>

      <View style={{ gap: spacing.sm, paddingTop: spacing.xs }}>
        <Button
          testID={`${testID}-sign-in`}
          label={signInLabel}
          onPress={onSignIn}
          variant="primary"
          fullWidth
        />
        <Button
          testID={`${testID}-create-account`}
          label={createAccountLabel}
          onPress={onCreateAccount}
          variant="secondary"
          fullWidth
        />
        {onDismiss ? (
          <Button
            testID={`${testID}-dismiss`}
            label={dismissLabel}
            onPress={onDismiss}
            variant="ghost"
            size="sm"
            fullWidth
          />
        ) : null}
      </View>

      {footnote ? (
        <AppText variant="labelSm" color="onSurfaceVariant" align="center">
          {footnote}
        </AppText>
      ) : null}
    </View>
  );

  if (mode === 'inline') {
    if (!visible) {
      return null;
    }
    return sheetContent;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={styles.modalRoot}>
        <Pressable
          testID={`${testID}-scrim`}
          accessibilityRole="button"
          accessibilityLabel="Close sign-in prompt"
          disabled={!onDismiss}
          onPress={onDismiss}
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: isDark ? colors.surfaceContainerLowest : colors.inverseSurface,
              opacity: isDark ? 0.65 : 0.45,
            },
          ]}
        />
        {sheetContent}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
  },
  inlineCard: {
    width: '100%',
  },
  handle: {
    width: 40,
    height: 4,
    alignSelf: 'center',
  },
});

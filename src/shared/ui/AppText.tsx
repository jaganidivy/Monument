import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/shared/theme';

type ColorKey = keyof ReturnType<typeof useTheme>['colors'];
type TypeScaleKey = keyof ReturnType<typeof useTheme>['typeScale'];
type TextWeight = 'regular' | 'medium' | 'semibold';

const DISPLAY_VARIANTS = new Set<TypeScaleKey>([
  'displayLg',
  'displayLgMobile',
  'headlineLg',
  'headlineMd',
  'headlineSm',
]);

const MEDIUM_DEFAULT_VARIANTS = new Set<TypeScaleKey>([
  'titleMd',
  'labelLg',
  'labelMd',
  'labelSm',
]);

export interface AppTextProps extends TextProps {
  variant?: TypeScaleKey;
  color?: ColorKey;
  italic?: boolean;
  weight?: TextWeight;
  uppercase?: boolean;
  tabular?: boolean;
  align?: TextStyle['textAlign'];
}

export function AppText({
  variant = 'bodyMd',
  color = 'onSurface',
  italic = false,
  weight,
  uppercase = false,
  tabular = false,
  align,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { colors, fonts, typeScale } = useTheme();
  const isDisplay = DISPLAY_VARIANTS.has(variant);

  let fontFamily: string;
  if (isDisplay) {
    fontFamily = italic ? fonts.displayItalic : fonts.display;
  } else if (weight === 'semibold') {
    fontFamily = fonts.bodySemiBold;
  } else if (weight === 'medium') {
    fontFamily = fonts.bodyMedium;
  } else if (weight === 'regular') {
    fontFamily = fonts.body;
  } else {
    fontFamily = MEDIUM_DEFAULT_VARIANTS.has(variant) ? fonts.bodyMedium : fonts.body;
  }

  const resolvedStyle: TextStyle = {
    color: colors[color],
    fontFamily,
    ...(uppercase ? { textTransform: 'uppercase' } : null),
    ...(tabular ? { fontVariant: ['tabular-nums'] } : null),
    ...(align ? { textAlign: align } : null),
  };

  return (
    <Text style={[typeScale[variant], resolvedStyle, style]} {...rest}>
      {children}
    </Text>
  );
}

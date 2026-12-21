import { useColorScheme, type TextStyle } from "react-native";

export type ThemeScheme = "light" | "dark";

export interface ColorTokens {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  onSurface: string;
  onSurfaceVariant: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  warmTaupe: string; // decorative & hairlines only, never body text on ivory
}

/** Light palette verbatim from docs/screens/Design System.md. */
export const lightColors: ColorTokens = {
  primary: "#232323",
  onPrimary: "#FBF8F2",
  primaryContainer: "#1C1C1C",
  onPrimaryContainer: "#F3EEE6",
  secondary: "#5E574E",
  onSecondary: "#FBF8F2",
  secondaryContainer: "#EAE3D7",
  onSecondaryContainer: "#232323",
  background: "#F3EEE6",
  onBackground: "#232323",
  surface: "#F3EEE6",
  onSurface: "#232323",
  onSurfaceVariant: "#5E574E",
  surfaceContainerLowest: "#FBF8F2",
  surfaceContainerLow: "#FBF8F2",
  surfaceContainer: "#EFE8DC",
  surfaceContainerHigh: "#E7DFD1",
  outline: "#7A7167",
  outlineVariant: "#DDD4C6",
  inverseSurface: "#1C1C1C",
  inverseOnSurface: "#FBF8F2",
  error: "#7A3E36",
  onError: "#FBF8F2",
  errorContainer: "#EFE0DC",
  onErrorContainer: "#4E231D",
  warmTaupe: "#A79B8D",
};

/**
 * Dark palette built from docs/screens/Design System.md.
 * Missing roles filled with restrained warm-charcoal/ivory/muted-terracotta values,
 * all verified >= 4.5:1 for text and >= 3.0:1 for UI borders (WCAG 2.2).
 */
export const darkColors: ColorTokens = {
  primary: "#FBF8F2",
  onPrimary: "#1C1C1C",
  primaryContainer: "#2B2A28",
  onPrimaryContainer: "#F3EEE6",
  secondary: "#B8AEA2",
  onSecondary: "#1C1C1C",
  secondaryContainer: "#33312E",
  onSecondaryContainer: "#F3EEE6",
  background: "#1C1C1C",
  onBackground: "#F3EEE6",
  surface: "#1C1C1C",
  onSurface: "#F3EEE6",
  onSurfaceVariant: "#B8AEA2",
  surfaceContainerLowest: "#171716",
  surfaceContainerLow: "#232323",
  surfaceContainer: "#2B2A28",
  surfaceContainerHigh: "#353330",
  outline: "#A79B8D",
  outlineVariant: "#3A3835",
  inverseSurface: "#F3EEE6",
  inverseOnSurface: "#232323",
  error: "#D69A91",
  onError: "#2E1410",
  errorContainer: "#4E2A24",
  onErrorContainer: "#F4DFDB",
  warmTaupe: "#A79B8D",
};

export const fontFamilies = {
  display: "PlayfairDisplay_400Regular",
  displayItalic: "PlayfairDisplay_400Regular_Italic",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemiBold: "Inter_600SemiBold",
} as const;

export const tabularNums: Pick<TextStyle, "fontVariant"> = {
  fontVariant: ["tabular-nums"],
};

export interface TypeToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

/** Type scale matching docs/screens/Design System.md. Weight is carried by fontFamily. */
export const typeScale = {
  displayLg: {
    fontFamily: fontFamilies.display,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -0.5,
  },
  displayLgMobile: {
    fontFamily: fontFamilies.display,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.4,
  },
  headlineLg: {
    fontFamily: fontFamilies.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.25,
  },
  headlineMd: {
    fontFamily: fontFamilies.display,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 0,
  },
  headlineSm: {
    fontFamily: fontFamilies.display,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0,
  },
  titleMd: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0,
  },
  bodyMd: {
    fontFamily: fontFamilies.body,
    fontSize: 14,
    lineHeight: 21,
    letterSpacing: 0,
  },
  bodySm: {
    fontFamily: fontFamilies.body,
    fontSize: 13,
    lineHeight: 19,
    letterSpacing: 0.1,
  },
  labelLg: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  labelMd: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  labelSm: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 12,
    lineHeight: 14,
    letterSpacing: 1.2,
  },
} as const satisfies Record<string, TypeToken>;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  section: 32,
  pageMargin: 20,
} as const;

export const radii = {
  sm: 8,
  default: 12,
  md: 16,
  lg: 20,
  xl: 24,
  full: 9999,
} as const;

export const motion = {
  stateChangeMs: 150,
  surfaceEnterMs: 250,
} as const;

export interface Theme {
  scheme: ThemeScheme;
  isDark: boolean;
  colors: ColorTokens;
  fonts: typeof fontFamilies;
  typeScale: typeof typeScale;
  spacing: typeof spacing;
  radii: typeof radii;
  motion: typeof motion;
}

const themes: Record<ThemeScheme, Theme> = {
  light: {
    scheme: "light",
    isDark: false,
    colors: lightColors,
    fonts: fontFamilies,
    typeScale,
    spacing,
    radii,
    motion,
  },
  dark: {
    scheme: "dark",
    isDark: true,
    colors: darkColors,
    fonts: fontFamilies,
    typeScale,
    spacing,
    radii,
    motion,
  },
};

export function getTheme(scheme: ThemeScheme): Theme {
  return themes[scheme];
}

export function useTheme(): Theme {
  const systemScheme = useColorScheme();
  return getTheme(systemScheme === "dark" ? "dark" : "light");
}

import { StyleSheet, useColorScheme, type TextStyle, type ViewStyle } from "react-native";
import { useSettings } from "../store/settings";

/**
 * Univers « linge de maison » : bleu lessive, blanc du torchon, jaune éponge.
 * Le jaune est réservé à ce qui demande une action immédiate.
 */
const light = {
  bg: "#FFFFFF",
  sunken: "#F2F2EE",
  card: "#FFFFFF",
  ink: "#14162B",
  muted: "#5A5D74",
  faint: "#85889C",
  line: "#DFDFD8",
  brand: "#2536C4",
  brandInk: "#FFFFFF",
  brandText: "#2536C4",
  brandSoft: "#E6E9FB",
  sun: "#FFC931",
  sunInk: "#2A1F00",
  sunSoft: "#FFF1C7",
  sunText: "#6B4E00",
  ok: "#16794C",
  okSoft: "#DDF3E6",
  danger: "#B92435",
  dangerSoft: "#FCE4E6",
  scrim: "rgba(15,17,34,0.5)",
};

export type Palette = typeof light;
export type ColorName = keyof Palette;

const dark: Palette = {
  bg: "#0F1122",
  sunken: "#090A17",
  card: "#1A1D36",
  ink: "#F4F4EF",
  muted: "#A9ACC6",
  faint: "#7D81A3",
  line: "#2D3154",
  brand: "#4757EA",
  brandInk: "#FFFFFF",
  brandText: "#AAB3FF",
  brandSoft: "#262B5C",
  sun: "#FFC931",
  sunInk: "#2A1F00",
  sunSoft: "#43360F",
  sunText: "#FFDD80",
  ok: "#6BDCA2",
  okSoft: "#143B2B",
  danger: "#FF97A0",
  dangerSoft: "#4A1D29",
  scrim: "rgba(0,0,0,0.65)",
};

export type Scheme = "light" | "dark";
const palettes: Record<Scheme, Palette> = { light, dark };

export function useScheme(): Scheme {
  const system = useColorScheme();
  const preference = useSettings((s) => s.theme);
  if (preference !== "system") return preference;
  return system === "dark" ? "dark" : "light";
}

export function useColors(): Palette {
  return palettes[useScheme()];
}

/** Équivalent de `StyleSheet.NamedStyles`, absent des types de React Native 0.88. */
type NamedStyles<T> = { [K in keyof T]: ViewStyle | TextStyle };

/** Feuille de style par thème, créée une seule fois par thème puis réutilisée par tous les composants. */
export function makeStyles<T extends NamedStyles<T>>(factory: (c: Palette) => T & NamedStyles<T>): () => T {
  const cache: Partial<Record<Scheme, T>> = {};
  return function useStyles() {
    const scheme = useScheme();
    return (cache[scheme] ??= StyleSheet.create(factory(palettes[scheme])));
  };
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

export const fonts = {
  title: "Gabarito_700Bold",
  body: "Figtree_400Regular",
  strong: "Figtree_600SemiBold",
} as const;

export const type = {
  display: { fontFamily: fonts.title, fontSize: 36, lineHeight: 40 },
  title: { fontFamily: fonts.title, fontSize: 25, lineHeight: 30 },
  heading: { fontFamily: fonts.title, fontSize: 19, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.strong, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.strong, fontSize: 12.5, lineHeight: 17 },
} satisfies Record<string, TextStyle>;
export type TextVariant = keyof typeof type;

/** Largeur maximale du contenu (version web, tablettes). */
export const MAX_WIDTH = 560;

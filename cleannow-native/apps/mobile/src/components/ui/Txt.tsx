import { Text, type TextProps } from "react-native";
import { type, useColors, type ColorName, type TextVariant } from "../../theme";

export interface TxtProps extends TextProps {
  variant?: TextVariant;
  color?: ColorName;
  center?: boolean;
  /** Chiffres de largeur fixe : les montants et les comptes à rebours ne bougent pas. */
  tabular?: boolean;
}

export function Txt({ variant = "body", color = "ink", center = false, tabular = false, style, ...props }: TxtProps) {
  const colors = useColors();
  return (
    <Text
      {...props}
      style={[type[variant], { color: colors[color] }, center && { textAlign: "center" }, tabular && { fontVariant: ["tabular-nums"] }, style]}
    />
  );
}

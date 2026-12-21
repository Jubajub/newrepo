import { View, type StyleProp, type ViewStyle } from "react-native";
import { useColors, type ColorName } from "../../theme";

/** Liteaux du torchon, signature visuelle de CleanNow : une bande large entre deux filets. */
export function Torchon({ color = "brandText", style }: { color?: ColorName; style?: StyleProp<ViewStyle> }) {
  const backgroundColor = useColors()[color];
  return (
    <View style={[{ gap: 3 }, style]} aria-hidden>
      <View style={{ height: 2, backgroundColor }} />
      <View style={{ height: 7, backgroundColor }} />
      <View style={{ height: 2, backgroundColor }} />
    </View>
  );
}

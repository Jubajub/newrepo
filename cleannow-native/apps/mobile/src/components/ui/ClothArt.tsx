import Svg, { ClipPath, Defs, G, Line, Path, Rect } from "react-native-svg";

const CLOTH = "M22 28 C70 44 130 46 180 30 C232 46 292 44 338 28 L330 168 C322 190 306 178 294 196 C280 214 262 190 246 204 C228 220 210 192 192 208 C172 224 156 194 138 206 C120 218 104 192 88 202 C70 212 58 186 44 192 C32 196 28 180 28 168 Z";
const FOLDS = ["M96 40 C90 90 104 140 90 198", "M180 32 C188 90 172 140 188 206", "M268 40 C260 92 276 140 262 198"];

/** Torchon à liteaux étendu sur son fil : l'illustration de l'écran d'accueil. */
export function ClothArt({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.62} viewBox="0 0 360 224" aria-hidden>
      <Defs>
        <ClipPath id="cloth">
          <Path d={CLOTH} />
        </ClipPath>
      </Defs>
      <Path d="M-4 18 C90 40 270 40 364 18" stroke="#8F9BF2" strokeWidth={3} fill="none" />
      <Path d={CLOTH} fill="#FFFFFF" />
      <G clipPath="url(#cloth)">
        <G fill="#FFC931">
          <Rect x={52} y={0} width={14} height={230} />
          <Rect x={294} y={0} width={14} height={230} />
        </G>
        <G stroke="#FFC931" strokeWidth={3}>
          <Line x1={46} y1={0} x2={46} y2={230} />
          <Line x1={72} y1={0} x2={72} y2={230} />
          <Line x1={288} y1={0} x2={288} y2={230} />
          <Line x1={314} y1={0} x2={314} y2={230} />
        </G>
        <Path d="M10 146 C70 162 130 160 180 148 C232 162 296 160 350 146" stroke="#2536C4" strokeWidth={13} fill="none" opacity={0.92} />
        <Path d="M10 133 C70 149 130 147 180 135 C232 149 296 147 350 133" stroke="#2536C4" strokeWidth={3} fill="none" opacity={0.92} />
        <Path d="M10 159 C70 175 130 173 180 161 C232 175 296 173 350 159" stroke="#2536C4" strokeWidth={3} fill="none" opacity={0.92} />
        {FOLDS.map((d) => (
          <Path key={d} d={d} stroke="#14162B" strokeWidth={16} opacity={0.07} fill="none" />
        ))}
      </G>
      {[22, 180, 338].map((x) => (
        <G key={x}>
          <Rect x={x - 6} y={x === 180 ? 20 : 12} width={12} height={30} rx={3} fill="#FFC931" />
          <Line x1={x} y1={x === 180 ? 24 : 16} x2={x} y2={x === 180 ? 46 : 38} stroke="#C99400" strokeWidth={2} />
        </G>
      ))}
    </Svg>
  );
}

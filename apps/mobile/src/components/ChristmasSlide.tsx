import { Image, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Path, Polygon, Rect } from "react-native-svg";
import { LiveIcon } from "./LiveIcon";

const DECEMBER = 11;
const DESIGN_WIDTH = 363;
const DESIGN_HEIGHT = 174;

/** The Christmas slide shows itself every December, then goes away. */
export function isChristmasSeason(): boolean {
  return new Date().getMonth() === DECEMBER;
}

const FAINT_TREES = [
  { x: 14, y: 96, size: 1.1 },
  { x: 92, y: 112, size: 0.9 },
  { x: 150, y: 30, size: 1.2 },
  { x: 176, y: 104, size: 0.8 },
];
const LIGHTS = [
  { x: 10, y: 15 },
  { x: 30, y: 21 },
  { x: 52, y: 21 },
  { x: 74, y: 14 },
  { x: 92, y: 5 },
];
const NEEDLES = [-62, -40, -18, 4, 26, 48];

function Ornament({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 2} viewBox="0 0 30 60">
      <Path d="M15 0V28" stroke="#F3D27A" strokeWidth={1.2} />
      <Rect x={11} y={26} width={8} height={5} rx={1.5} fill="#E8B93C" />
      <Circle cx={15} cy={44} r={14} fill="#D3222B" />
      <Path d="M3 41q12 7 24 0M4 49q11 6 22 0" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.4} fill="none" />
      <Circle cx={10} cy={38} r={3} fill="#fff" fillOpacity={0.55} />
    </Svg>
  );
}

/** Ikay's own Christmas artwork, drawn to fill a carousel slide. */
export function ChristmasSlide({ width }: { width: number }) {
  // Everything scales off the 363pt-wide phone design.
  const s = width / DESIGN_WIDTH;
  const headline = { fontSize: 25 * s, lineHeight: 28 * s, letterSpacing: -0.5 * s };

  return (
    <View style={styles.fill}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${DESIGN_WIDTH} ${DESIGN_HEIGHT}`}>
        <Rect width={DESIGN_WIDTH} height={DESIGN_HEIGHT} fill="#17683A" />
        {FAINT_TREES.map((t) => (
          <Path
            key={t.x}
            transform={`translate(${t.x} ${t.y}) scale(${t.size})`}
            d="M15 0l10 14h-5l9 13h-6l10 14H-3L7 27H1l9-13H5zM12 41h6v7h-6z"
            fill="#0F5530"
            fillOpacity={0.6}
          />
        ))}
        <Polygon points={`268,0 ${DESIGN_WIDTH},0 ${DESIGN_WIDTH},${DESIGN_HEIGHT} 306,${DESIGN_HEIGHT} 236,62`} fill="#FCDD35" />
        <Path d="M0 8Q42 32 100 0" stroke="#0B3F23" strokeWidth={1.2} fill="none" />
        {LIGHTS.map((l) => (
          <G key={l.x}>
            <Circle cx={l.x} cy={l.y + 4} r={6} fill="#FFE58A" fillOpacity={0.25} />
            <Circle cx={l.x} cy={l.y + 4} r={2.6} fill="#FFEFA8" />
          </G>
        ))}
        <G transform={`translate(${DESIGN_WIDTH} -4)`}>
          {NEEDLES.map((angle) => (
            <Path
              key={angle}
              transform={`rotate(${angle + 90})`}
              d="M0 0L4 14L0 30L-4 14ZM-1 20L-8 32M1 20L8 32M0 28V44M-1 32L-6 42M1 32L6 42"
              fill="#1F7A41"
              stroke="#1F7A41"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          ))}
          <Circle cx={-9} cy={15} r={4} fill="#D3222B" />
          <Circle cx={-17} cy={11} r={4} fill="#B81C25" />
        </G>
      </Svg>

      <Image
        source={require("../../assets/home/basket-cutout.png")}
        style={{ position: "absolute", right: 6 * s, bottom: -4 * s, width: 176 * s, height: 116 * s }}
        resizeMode="contain"
      />
      <View style={{ position: "absolute", left: 212 * s, top: -20 * s }}>
        <LiveIcon motion="sway" every={2000}>
          <Ornament size={25 * s} />
        </LiveIcon>
      </View>
      <View style={{ position: "absolute", left: 282 * s, top: -22 * s }}>
        <LiveIcon motion="sway" every={2700}>
          <Ornament size={21 * s} />
        </LiveIcon>
      </View>

      <View style={{ position: "absolute", left: 17 * s, top: 34 * s }}>
        <Text style={[styles.headline, headline]}>Merry Christmas!</Text>
        <Text style={[styles.headline, headline]}>Fill your</Text>
        <Text style={[styles.headline, headline]}>festive basket</Text>
        <View
          style={[styles.pill, { marginTop: 11 * s, paddingHorizontal: 14 * s, paddingVertical: 5 * s, borderRadius: 16 * s }]}
        >
          <Text style={[styles.pillText, { fontSize: 12.5 * s, lineHeight: 17 * s }]}>Shop now</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%", overflow: "hidden" },
  headline: { color: "#fff", fontWeight: "800" },
  pill: { alignSelf: "flex-start", backgroundColor: "#FCDD35" },
  pillText: { color: "#14532D", fontWeight: "800" },
});

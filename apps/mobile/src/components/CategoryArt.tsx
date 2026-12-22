import type { ReactNode } from "react";
import { Image, View, type ImageSourcePropType } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";

const INK = "#2B2B2B";

const IMAGES: { match: RegExp; source: ImageSourcePropType }[] = [
  { match: /bean|legume/i, source: require("../../assets/home/cat-beans.png") },
  { match: /canned|packaged/i, source: require("../../assets/home/cat-canned.png") },
  { match: /fresh|produce/i, source: require("../../assets/home/cat-produce.png") },
  { match: /garri|swallow|flour/i, source: require("../../assets/home/cat-garri.png") },
];

// Drawn in the same outlined, flat-shaded style as the image set above.
const DRAWINGS: { match: RegExp; art: ReactNode }[] = [
  {
    match: /household/i,
    art: (
      <>
        <Path d="M14 40h20v44q0 4-4 4H18q-4 0-4-4z" fill="#3B9BDC" />
        <Path d="M18 40l3-12h8l4 12z" fill="#EAF4FB" />
        <Path d="M16 16h20l6 6v4H30v4h-9v-6h-5z" fill="#DA262A" />
        <Path d="M42 24l4 7" />
        <Rect x={17} y={52} width={14} height={18} rx={2} fill="#FFFFFF" />
        <Rect x={46} y={56} width={40} height={32} rx={5} fill="#F6C945" />
        <Path d="M46 66h40" />
        <Circle cx={56} cy={76} r={3} fill="#D9A21B" />
        <Circle cx={68} cy={80} r={2.5} fill="#D9A21B" />
        <Circle cx={77} cy={74} r={3} fill="#D9A21B" />
        <Circle cx={62} cy={44} r={6} fill="#D8EFFB" />
        <Circle cx={76} cy={36} r={8} fill="#D8EFFB" />
      </>
    ),
  },
  {
    match: /oil/i,
    art: (
      <>
        <Path d="M28 10h14v12q12 6 12 20v42q0 5-5 5H21q-5 0-5-5V42q0-14 12-20z" fill="#F4B92F" />
        <Rect x={26} y={8} width={18} height={9} rx={2} fill="#DA262A" />
        <Rect x={16} y={48} width={38} height={24} fill="#FFF6DC" />
        <Path d="M35 52q-7 9 0 15q7-6 0-15z" fill="#E59A17" />
        <Path d="M58 70h28q0 18-14 18t-14-18z" fill="#6E6A6A" />
        <Ellipse cx={72} cy={70} rx={14} ry={4} fill="#F7D064" />
      </>
    ),
  },
  {
    match: /rice|grain/i,
    art: (
      <>
        <Path d="M18 24q-8 34 0 62h36q8-28 0-62z" fill="#E7C98F" />
        <Path d="M20 10q16 6 32 0l-3 14H23z" fill="#D4AE68" />
        <Line x1={20} y1={24} x2={52} y2={24} stroke="#DA262A" strokeWidth={4} />
        <Ellipse cx={36} cy={50} rx={13} ry={10} fill="#FFF8E8" />
        <Path d="M36 57V44M36 50l-5-4M36 50l5-4M36 55l-5-4M36 55l5-4" stroke="#B07B1E" />
        <Path d="M50 72q3-16 18-16t18 16z" fill="#FFFFFF" />
        <Path d="M48 71h40q-2 18-20 18T48 71z" fill="#6E6A6A" />
        <Path d="M60 65l4-2M68 62l4 2M74 68l4-2" stroke="#B9B2A3" />
      </>
    ),
  },
  {
    match: /snack|beverage/i,
    art: (
      <>
        <Path d="M12 18l4 3 4-3 4 3 4-3 4 3 4-3 4 3 4-3v66l-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3z" fill="#DA262A" />
        <Ellipse cx={28} cy={50} rx={12} ry={14} fill="#F9D45C" />
        <Path d="M22 50q6-7 12 0" />
        <Path d="M52 34h32l-4 54H56z" fill="#F28C28" />
        <Path d="M50 28h36v7H50z" fill="#FFFFFF" />
        <Path d="M66 28l4-18 9-2" fill="none" stroke="#2F7D32" strokeWidth={4} />
        <Circle cx={68} cy={60} r={9} fill="#FFD27A" />
        <Path d="M68 51v18M59 60h18" stroke="#F28C28" />
      </>
    ),
  },
  {
    match: /spice|season/i,
    art: (
      <>
        <Rect x={14} y={30} width={32} height={58} rx={6} fill="#D9532C" />
        <Path d="M16 30V16q0-6 6-6h16q6 0 6 6v14z" fill="#8A8787" />
        <Circle cx={25} cy={18} r={1.5} fill={INK} />
        <Circle cx={35} cy={18} r={1.5} fill={INK} />
        <Rect x={14} y={46} width={32} height={24} fill="#FFF3DC" />
        <Path d="M22 62q12 2 16-10q-14-2-16 10z" fill="#57A639" />
        <Path d="M56 40q26 2 28 30q1 12-8 18q2-34-20-48z" fill="#DA262A" />
        <Path d="M56 40q-4-8 2-14" stroke="#2F7D32" strokeWidth={4} fill="none" />
      </>
    ),
  },
];

const FALLBACK: ReactNode = (
  <>
    <Path d="M16 38h68l-8 48H24z" fill="#E0B270" />
    <Path d="M30 38q2-26 20-26t20 26" fill="none" strokeWidth={4} />
    <Path d="M36 48v28M50 48v28M64 48v28" />
  </>
);

/** Illustration for a category tile, picked by category name. */
export function CategoryArt({ name, size }: { name: string; size: number }) {
  const image = IMAGES.find((i) => i.match.test(name));
  if (image) {
    return <Image source={image.source} style={{ width: size, height: size }} resizeMode="contain" />;
  }
  const art = DRAWINGS.find((d) => d.match.test(name))?.art ?? FALLBACK;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <G stroke={INK} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
          {art}
        </G>
      </Svg>
    </View>
  );
}

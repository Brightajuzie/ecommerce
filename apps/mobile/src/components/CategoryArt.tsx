import { useState, type ReactNode } from "react";
import { Image, View, type ImageSourcePropType } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { optimizedImageUrl } from "../utils/image";

const INK = "#2B2B2B";

// Photo cut-outs; sources and licences are listed in assets/home/CREDITS.md.
const IMAGES: { match: RegExp; source: ImageSourcePropType }[] = [
  { match: /bean|legume/i, source: require("../../assets/home/group-beans.png") },
  { match: /canned|packaged/i, source: require("../../assets/home/group-canned.png") },
  { match: /fresh|produce/i, source: require("../../assets/home/group-produce.png") },
  { match: /garri|swallow|flour/i, source: require("../../assets/home/group-garri.png") },
  { match: /household/i, source: require("../../assets/home/group-household.png") },
  { match: /oil/i, source: require("../../assets/home/group-oils.png") },
  { match: /rice|grain/i, source: require("../../assets/home/group-rice.png") },
  { match: /snack|beverage/i, source: require("../../assets/home/group-snacks.png") },
  { match: /spice|season/i, source: require("../../assets/home/group-spices.png") },
];

const FALLBACK: ReactNode = (
  <>
    <Path d="M16 38h68l-8 48H24z" fill="#E0B270" />
    <Path d="M30 38q2-26 20-26t20 26" fill="none" strokeWidth={4} />
    <Path d="M36 48v28M50 48v28M64 48v28" />
  </>
);

/** A category's uploaded logo, or else a picture picked by its name. */
export function CategoryArt({
  name,
  logoUrl,
  size,
}: {
  name: string;
  logoUrl?: string | null;
  size: number;
}) {
  // The URL rather than a flag, so a replaced logo gets a fresh try.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (logoUrl && logoUrl !== failedUrl) {
    return (
      <Image
        source={{ uri: optimizedImageUrl(logoUrl, size * 2) }}
        style={{ width: size, height: size, borderRadius: 10 }}
        resizeMode="contain"
        onError={() => setFailedUrl(logoUrl)}
      />
    );
  }
  const image = IMAGES.find((i) => i.match.test(name));
  if (image) {
    return <Image source={image.source} style={{ width: size, height: size }} resizeMode="contain" />;
  }
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <G stroke={INK} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
          {FALLBACK}
        </G>
      </Svg>
    </View>
  );
}

import { Pressable, Text, View } from "react-native";
import type { CategoryDto } from "@ikaystores/shared";
import { useThemedStyles } from "../theme/useThemedStyles";
import { CategoryArt } from "./CategoryArt";

// Soft fills with a matching outline, cycled so neighbours differ.
const TINTS = [
  { fill: "#FBEFE8", outline: "#E08A4C" },
  { fill: "#FBF9E9", outline: "#B9AE45" },
  { fill: "#F7F4F6", outline: "#CFA3B4" },
  { fill: "#ECF3EE", outline: "#3F8F55" },
];

/** Outlined illustrated category button, shared by Home and Categories. */
export function CategoryTile({
  category,
  index,
  active = false,
  onPress,
}: {
  category: CategoryDto;
  index: number;
  active?: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles((colors, { primaryColor }) => ({
    tile: { width: 88, alignItems: "center" as const },
    box: {
      width: 84,
      height: 78,
      borderRadius: 24,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      borderWidth: 1,
    },
    boxActive: { borderWidth: 2.5, borderColor: primaryColor },
    label: {
      marginTop: 7,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "500" as const,
      color: colors.text,
      textAlign: "center" as const,
    },
    labelActive: { color: primaryColor },
    pressed: { opacity: 0.7 },
  }));

  const tint = TINTS[index % TINTS.length];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={category.name}
      accessibilityState={{ selected: active }}
    >
      <View
        style={[styles.box, { backgroundColor: tint.fill, borderColor: tint.outline }, active && styles.boxActive]}
      >
        <CategoryArt name={category.name} logoUrl={category.logoUrl} size={64} />
      </View>
      <Text numberOfLines={3} style={[styles.label, active && styles.labelActive]}>
        {category.name.replace(/ Foods$/, "")}
      </Text>
    </Pressable>
  );
}

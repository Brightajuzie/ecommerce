import { Pressable, Text, View } from "react-native";
import type { CategoryDto } from "@ikaystores/shared";
import { useThemedStyles } from "../theme/useThemedStyles";
import { CategoryArt } from "./CategoryArt";

// Soft tints from the mobile design, cycled so neighbours differ.
const TINTS = ["#FDF0DC", "#F5E4DC", "#F1EEE6", "#FCE6D8", "#E3F0E3"];

/** Round illustrated category button, shared by Home and Categories. */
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
    tile: { width: 80, alignItems: "center" as const },
    circle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      borderWidth: 2,
      borderColor: "transparent",
    },
    circleActive: { borderColor: primaryColor },
    label: {
      marginTop: 7,
      fontSize: 12.5,
      lineHeight: 16,
      fontWeight: "600" as const,
      color: colors.text,
      textAlign: "center" as const,
    },
    labelActive: { color: primaryColor },
    pressed: { opacity: 0.7 },
  }));

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={category.name}
      accessibilityState={{ selected: active }}
    >
      <View
        style={[styles.circle, { backgroundColor: TINTS[index % TINTS.length] }, active && styles.circleActive]}
      >
        <CategoryArt name={category.name} size={46} />
      </View>
      <Text numberOfLines={3} style={[styles.label, active && styles.labelActive]}>
        {category.name.replace(/ Foods$/, "")}
      </Text>
    </Pressable>
  );
}

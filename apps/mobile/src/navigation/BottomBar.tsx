import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { LiveIcon } from "../components/LiveIcon";
import { useTheme } from "../theme/ThemeContext";
import { useThemedStyles } from "../theme/useThemedStyles";

/** Bottom navigation for the buyer storefront on phones (native and web). */
export function BottomBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles((colors, { primaryColor }) => ({
    bar: {
      flexDirection: "row" as const,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    item: { flex: 1, height: 58, alignItems: "center" as const, justifyContent: "center" as const, gap: 3 },
    label: { fontSize: 11, lineHeight: 14, fontWeight: "600" as const },
    labelActive: { fontWeight: "800" as const },
    badge: {
      position: "absolute" as const,
      top: -5,
      right: -11,
      minWidth: 17,
      height: 17,
      borderRadius: 9,
      paddingHorizontal: 4,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      backgroundColor: primaryColor,
    },
    badgeText: { color: "#fff", fontSize: 10, lineHeight: 13, fontWeight: "800" as const },
  }));

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const color = focused ? theme.primaryColor : theme.colors.textSecondary;
        const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);
        const badge = options.tabBarBadge;
        return (
          <Pressable
            key={route.key}
            style={styles.item}
            onPress={() => {
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={badge !== undefined ? `${label}, ${badge} items` : label}
          >
            <View>
              <LiveIcon motion="pop" playOn={focused}>
                {options.tabBarIcon?.({ focused, color, size: 23 })}
              </LiveIcon>
              {badge !== undefined && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{badge}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.label, { color }, focused && styles.labelActive]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

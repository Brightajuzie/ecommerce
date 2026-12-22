import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { SettingsApi } from "../api/endpoints";
import { useTheme } from "../theme/ThemeContext";
import { useThemedStyles } from "../theme/useThemedStyles";
import { CategoryArt } from "./CategoryArt";
import { LiveIcon, type LiveMotion } from "./LiveIcon";

const SIDE_MARGIN = 15;

/** "This week" staples promo card. */
export function PromoCard({ onPress }: { onPress: () => void }) {
  const styles = useThemedStyles((colors, { scheme, primaryColor }) => {
    const dark = scheme === "dark";
    return {
      card: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 14,
        marginHorizontal: SIDE_MARGIN,
        marginTop: 20,
        padding: 18,
        borderRadius: 16,
        backgroundColor: dark ? "#14291D" : "#ECFDF3",
      },
      text: { flex: 1, alignItems: "flex-start" as const },
      tag: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        backgroundColor: dark ? "#1F4A31" : "#CDEFD9",
      },
      tagText: {
        fontSize: 11,
        fontWeight: "800" as const,
        letterSpacing: 0.5,
        color: dark ? "#CDEFD9" : "#14532D",
      },
      title: { marginTop: 10, fontSize: 20, lineHeight: 25, fontWeight: "800" as const, color: colors.text },
      body: { marginTop: 5, fontSize: 13, lineHeight: 18, color: colors.textSecondary },
      button: {
        marginTop: 13,
        height: 44,
        paddingHorizontal: 17,
        borderRadius: 12,
        justifyContent: "center" as const,
        backgroundColor: primaryColor,
      },
      buttonText: { color: "#fff", fontSize: 14, fontWeight: "700" as const },
      art: {
        width: 112,
        height: 132,
        borderRadius: 14,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: "#CDEFD9",
      },
    };
  });

  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>THIS WEEK</Text>
        </View>
        <Text style={styles.title}>Market-day deals on staples</Text>
        <Text style={styles.body}>Bulk prices on rice, beans and oil.</Text>
        <Pressable style={styles.button} onPress={onPress} accessibilityRole="button">
          <Text style={styles.buttonText}>Shop deals</Text>
        </Pressable>
      </View>
      <View style={styles.art}>
        <CategoryArt name="Rice" size={92} />
      </View>
    </View>
  );
}

/** Delivery / payment / freshness reassurance strip. */
export function ServiceStrip() {
  const theme = useTheme();
  // Same key/cache as ThemeContext and Checkout. Pay on delivery is an admin
  // switch, so it's only advertised while it's actually offered.
  const settingsQuery = useQuery({ queryKey: ["settings"], queryFn: SettingsApi.get, staleTime: 5 * 60_000 });
  const styles = useThemedStyles((colors) => ({
    strip: {
      flexDirection: "row" as const,
      gap: 8,
      marginHorizontal: SIDE_MARGIN,
      marginTop: 15,
      paddingHorizontal: 10,
      paddingVertical: 15,
      borderRadius: 14,
      backgroundColor: colors.surfaceAlt,
    },
    item: { flex: 1, alignItems: "center" as const },
    icon: { height: 24, justifyContent: "center" as const },
    title: {
      marginTop: 7,
      fontSize: 12.5,
      lineHeight: 16,
      fontWeight: "700" as const,
      color: colors.text,
      textAlign: "center" as const,
    },
    body: { marginTop: 3, fontSize: 11.5, lineHeight: 15, color: colors.textMuted, textAlign: "center" as const },
  }));

  const items: { icon: ReactNode; motion: LiveMotion; title: string; body: string }[] = [
    { icon: <MaterialCommunityIcons name="truck-outline" size={24} color={theme.primaryColor} />, motion: "drive", title: "Same-day delivery", body: "To your door" },
    {
      icon: <Ionicons name="card-outline" size={23} color={theme.primaryColor} />,
      motion: "bob",
      title: "Pay your way",
      body: settingsQuery.data?.codEnabled ? "Card, transfer or on delivery" : "Card or transfer",
    },
    { icon: <Ionicons name="leaf-outline" size={22} color={theme.primaryColor} />, motion: "sway", title: "Freshness promise", body: "Easy returns" },
  ];

  return (
    <View style={styles.strip}>
      {items.map((item, i) => (
        <View key={item.title} style={styles.item}>
          <View style={styles.icon}>
            <LiveIcon motion={item.motion} every={2400 + i * 500}>
              {item.icon}
            </LiveIcon>
          </View>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.body}>{item.body}</Text>
        </View>
      ))}
    </View>
  );
}

import { useState } from "react";
import { Image, Platform, Pressable, ScrollView, Text, View, useWindowDimensions, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { UserRole } from "@ikaystores/shared";
import { useAuthStore } from "../store/authStore";
import { useTheme } from "../theme/ThemeContext";
import { useThemedStyles } from "../theme/useThemedStyles";
import { PRIVACY_POLICY_URL, openLegalLink } from "../utils/legalLinks";

export const WEB_NAV_BREAKPOINT = 768;
const BAR_HEIGHT = 60;

export function ResponsiveTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const isWide = width >= WEB_NAV_BREAKPOINT;
  const styles = useThemedStyles((colors) => ({
    barWide: {
      height: BAR_HEIGHT,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      paddingHorizontal: 24,
      shadowColor: "#000",
      shadowOpacity: 0.1,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 3,
    },
    wrapperNarrow: {
      ...(Platform.OS === "web" ? ({ position: "relative" } as const) : null),
      zIndex: 30,
    },
    barNarrow: {
      height: BAR_HEIGHT,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "space-between" as const,
      paddingHorizontal: 16,
      shadowColor: "#000",
      shadowOpacity: 0.1,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 3,
    },
    hamburgerButton: { padding: 4 },
    brandRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
    brandLogo: { height: 36, width: 82 },
    navItemsRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 4 },
    // An admin has more tabs than fit on a laptop, so the tabs scroll and
    // the store button beside them stays in view.
    wideRight: { flexShrink: 1, flexDirection: "row" as const, alignItems: "center" as const, marginLeft: 12 },
    navScroll: { flexGrow: 0, flexShrink: 1, scrollbarWidth: "thin" } as ViewStyle,
    navItemRow: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      height: BAR_HEIGHT,
      paddingHorizontal: 14,
      borderBottomWidth: 3,
      borderBottomColor: "transparent",
    },
    navItemRowActive: { borderBottomColor: theme.primaryColor },
    navItemStack: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6, padding: 10 },
    navItemBlock: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderRadius: 8,
      marginHorizontal: 8,
      marginVertical: 2,
    },
    iconWrap: { position: "relative" as const },
    badge: {
      position: "absolute" as const,
      top: -6,
      right: -10,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 3,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" as const },
    navItemText: { fontSize: 14, fontWeight: "600" as const },
    navItemTextActive: { fontWeight: "800" as const },
    backdrop: {
      position: (Platform.OS === "web" ? "fixed" : "absolute") as "absolute",
      top: BAR_HEIGHT,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 20,
    },
    dropdown: {
      position: "absolute" as const,
      top: BAR_HEIGHT,
      left: 0,
      right: 0,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: 8,
      zIndex: 30,
      shadowColor: "#000",
      shadowOpacity: 0.1,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    roleSwitchButton: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 18,
      backgroundColor: theme.primaryColor,
      marginLeft: 8,
    },
    roleSwitchText: {
      color: "#fff",
      fontSize: 13,
      fontWeight: "700" as const,
    },
    dropdownRoleSwitch: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderRadius: 8,
      marginHorizontal: 8,
      marginVertical: 4,
      backgroundColor: colors.surfaceAlt,
    },
    dropdownRoleSwitchText: {
      fontSize: 14,
      fontWeight: "700" as const,
      color: theme.primaryColor,
    },
  }));

  const user = useAuthStore((s) => s.user);
  const viewAsBuyer = useAuthStore((s) => s.viewAsBuyer);
  const setViewAsBuyer = useAuthStore((s) => s.setViewAsBuyer);
  const isAdmin =
    user?.role === UserRole.ADMIN ||
    user?.role === UserRole.SUPER_ADMIN ||
    user?.role === UserRole.EDITOR;

  const goTo = (routeName: string, routeKey: string, isFocused: boolean) => {
    const event = navigation.emit({ type: "tabPress", target: routeKey, canPreventDefault: true });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(routeName);
    }
    setMenuOpen(false);
  };

  const items = state.routes.map((route, index) => {
    const { options } = descriptors[route.key];
    const label = typeof options.title === "string" ? options.title : route.name;
    const isFocused = state.index === index;
    const color = isFocused ? theme.primaryColor : theme.colors.textMuted;
    const icon = options.tabBarIcon?.({ focused: isFocused, color, size: 18 });
    const badge = options.tabBarBadge;
    return { route, index, label, isFocused, color, icon, badge };
  });

  const renderItem = (
    item: (typeof items)[number],
    layout: "row" | "stack" | "block",
  ) => (
    <Pressable
      key={item.route.key}
      onPress={() => goTo(item.route.name, item.route.key, item.isFocused)}
      accessibilityRole="tab"
      accessibilityState={{ selected: item.isFocused }}
      accessibilityLabel={item.label}
      style={[
        layout === "row" && styles.navItemRow,
        layout === "stack" && styles.navItemStack,
        layout === "block" && styles.navItemBlock,
        item.isFocused && layout === "row" && styles.navItemRowActive,
        item.isFocused && layout === "block" && { backgroundColor: theme.accentColor ?? "#F0FDF4" },
      ]}
    >
      <View style={styles.iconWrap}>
        {item.icon}
        {item.badge !== undefined && (
          <View style={[styles.badge, { backgroundColor: theme.primaryColor }]}>
            <Text style={styles.badgeText}>{item.badge}</Text>
          </View>
        )}
      </View>
      <Text style={[styles.navItemText, { color: item.color }, item.isFocused && styles.navItemTextActive]}>
        {item.label}
      </Text>
    </Pressable>
  );

  const Brand = (
    <Pressable
      style={styles.brandRow}
      onPress={() => goTo(state.routes[0].name, state.routes[0].key, state.index === 0)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Ikaystores Home"
    >
      {theme.logoUrl ? (
        <Image source={{ uri: theme.logoUrl }} style={styles.brandLogo} resizeMode="contain" />
      ) : (
        <Image
          source={require("../../assets/logo-green.png")}
          style={styles.brandLogo}
          resizeMode="contain"
        />
      )}
    </Pressable>
  );

  if (isWide) {
    return (
      <View style={[styles.barWide, { backgroundColor: theme.colors.surface }]}>
        {Brand}
        <View style={styles.wideRight}>
          <ScrollView horizontal style={styles.navScroll} contentContainerStyle={styles.navItemsRow}>
            {items.map((item) => renderItem(item, "row"))}
            {PRIVACY_POLICY_URL && (
              <Pressable
                style={styles.navItemRow}
                onPress={() => openLegalLink(PRIVACY_POLICY_URL)}
                accessibilityRole="link"
                accessibilityLabel="Privacy policy"
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={theme.colors.textMuted} />
                <Text style={[styles.navItemText, { color: theme.colors.textMuted }]}>Privacy</Text>
              </Pressable>
            )}
          </ScrollView>
          {isAdmin && (
            <Pressable
              style={styles.roleSwitchButton}
              onPress={() => setViewAsBuyer(!viewAsBuyer)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={viewAsBuyer ? "Go to Admin Dashboard" : "View Live Store"}
            >
              <Ionicons name={viewAsBuyer ? "grid-outline" : "storefront-outline"} size={15} color="#fff" />
              <Text style={styles.roleSwitchText}>{viewAsBuyer ? "Dashboard" : "View Store"}</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrapperNarrow}>
      <View style={[styles.barNarrow, { backgroundColor: theme.colors.surface }]}>
        {Brand}
        <Pressable
          onPress={() => setMenuOpen((open) => !open)}
          hitSlop={10}
          style={styles.hamburgerButton}
          accessibilityRole="button"
          accessibilityLabel={menuOpen ? "Close menu" : "Open navigation menu"}
        >
          <Ionicons name={menuOpen ? "close" : "menu"} size={26} color={theme.primaryColor} />
        </Pressable>
      </View>
      {menuOpen && (
        <>
          <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)} />
          <View style={styles.dropdown}>
            {isAdmin && (
              <Pressable
                style={styles.dropdownRoleSwitch}
                onPress={() => {
                  setMenuOpen(false);
                  setViewAsBuyer(!viewAsBuyer);
                }}
              >
                <Ionicons name={viewAsBuyer ? "grid" : "storefront"} size={18} color={theme.primaryColor} />
                <Text style={styles.dropdownRoleSwitchText}>
                  {viewAsBuyer ? "Back to Admin Dashboard" : "View Live Store"}
                </Text>
              </Pressable>
            )}
            {items.map((item) => renderItem(item, "block"))}
            {PRIVACY_POLICY_URL && (
              <Pressable
                style={styles.navItemBlock}
                onPress={() => {
                  setMenuOpen(false);
                  openLegalLink(PRIVACY_POLICY_URL);
                }}
                accessibilityRole="link"
                accessibilityLabel="Privacy policy"
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={theme.colors.textMuted} />
                <Text style={[styles.navItemText, { color: theme.colors.textMuted }]}>Privacy Policy</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
    </View>
  );
}

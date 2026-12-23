import type { ReactElement } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StackActions, useNavigation, type NavigationProp } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useAuthStore } from "../store/authStore";
import { useTheme } from "../theme/ThemeContext";
import { useThemedStyles } from "../theme/useThemedStyles";
import type { BuyerStackParamList } from "./types";

const BUTTON_HEIGHT = 34;
// Stacked screens start their own header row 60px down.
const SCREEN_HEADER_TOP = 60;
// Room for the brand logo some admin screens keep at the right of that row.
const ADMIN_LOGO_SPACE = 100;

/** Returns a function that opens the store's Home page from any stacked page. */
function useGoHome() {
  const navigation = useNavigation<NavigationProp<BuyerStackParamList>>();
  const setViewAsBuyer = useAuthStore((s) => s.setViewAsBuyer);
  return () => {
    const routeNames: string[] = navigation.getState()?.routeNames ?? [];
    if (routeNames.includes("BuyerTabs")) {
      // popTo, not navigate: navigate would stack a second copy of the tabs.
      navigation.dispatch(StackActions.popTo("BuyerTabs", { screen: "Home" }));
    } else {
      // Vendor and admin pages live in their own navigator. Viewing the store
      // swaps in the buyer one, which opens on Home.
      setViewAsBuyer(true);
    }
  };
}

function HomeButton() {
  const goHome = useGoHome();
  const theme = useTheme();
  const styles = useThemedStyles((colors) => ({
    button: {
      height: BUTTON_HEIGHT,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 5,
      paddingHorizontal: 12,
      borderRadius: BUTTON_HEIGHT / 2,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    pressed: { opacity: 0.7 },
    label: { fontSize: 13, fontWeight: "700" as const, color: theme.primaryColor },
  }));

  return (
    <Pressable
      onPress={goHome}
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel="Go to Home page"
    >
      <Ionicons name="home" size={15} color={theme.primaryColor} />
      <Text style={styles.label}>Home</Text>
    </Pressable>
  );
}

/** For screens that use the built-in header, which has no side margin on the web. */
export function HeaderHomeButton() {
  return (
    <View style={{ marginRight: Platform.OS === "web" ? 16 : 0 }}>
      <HomeButton />
    </View>
  );
}

function FloatingHomeButton({ besideLogo }: { besideLogo: boolean }) {
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top + 4, 14);
  const overlapsHeader = top + BUTTON_HEIGHT > SCREEN_HEADER_TOP;
  return (
    <View
      style={{ position: "absolute", top, right: besideLogo && overlapsHeader ? ADMIN_LOGO_SPACE : 16, zIndex: 10 }}
      pointerEvents="box-none"
    >
      <HomeButton />
    </View>
  );
}

// Tab pages have the tab bar, and these two have a header with its own button.
const HAS_OWN_HOME_LINK = ["BuyerTabs", "VendorTabs", "AdminTabs", "ProductDetail", "PaymentWebView"];

const ADMIN_PAGES_WITH_LOGO = ["SlideForm", "UserForm", "VendorChat", "BroadcastMessage", "Notifications"];

/** `screenLayout` for the stacks, so every page opened on top of the tabs gets a Home button. */
export function homeButtonLayout({ children, route }: { children: ReactElement; route: { name: string } }) {
  if (HAS_OWN_HOME_LINK.includes(route.name)) return children;
  return (
    <View style={{ flex: 1 }}>
      {children}
      <FloatingHomeButton besideLogo={ADMIN_PAGES_WITH_LOGO.includes(route.name)} />
    </View>
  );
}

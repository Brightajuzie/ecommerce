import { Platform, useWindowDimensions } from "react-native";
import { createBottomTabNavigator, type BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { HomeScreen } from "../screens/buyer/HomeScreen";
import { CartScreen } from "../screens/buyer/CartScreen";
import { OrderHistoryScreen } from "../screens/buyer/OrderHistoryScreen";
import { ProfileScreen } from "../screens/buyer/ProfileScreen";
import { CartApi } from "../api/endpoints";
import { useAuthStore } from "../store/authStore";
import { useGuestCartStore } from "../store/guestCartStore";
import { useTheme } from "../theme/ThemeContext";
import { ResponsiveTabBar, WEB_NAV_BREAKPOINT } from "./ResponsiveTabBar";
import type { BuyerTabParamList } from "./types";

const Tab = createBottomTabNavigator<BuyerTabParamList>();

const TAB_ICONS: Record<keyof BuyerTabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: "home",
  Cart: "cart",
  Orders: "receipt",
  Profile: "person",
};

// Home draws its own header (logo, search, alerts, account) on phone-sized
// web, so the shared bar would just be a second logo stacked above it.
function BuyerWebTabBar(props: BottomTabBarProps) {
  const { width } = useWindowDimensions();
  const onHome = props.state.routes[props.state.index].name === "Home";
  return onHome && width < WEB_NAV_BREAKPOINT ? null : <ResponsiveTabBar {...props} />;
}

export function BuyerTabNavigator() {
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  // Shares the same "cart" query key/cache as CartScreen and the add-to-cart
  // mutations, so the badge updates immediately after adding/removing items
  // without any extra network calls of its own.
  const cartQuery = useQuery({ queryKey: ["cart"], queryFn: CartApi.get, enabled: !!user });
  // Logged-out shoppers have no server cart to query (CartApi.get is
  // disabled above) — their items live in guestCartStore instead, same as
  // CartScreen/ProductDetailScreen already read from for that case.
  const guestItems = useGuestCartStore((s) => s.items);
  const cartCount = user
    ? (cartQuery.data?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0)
    : guestItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Tab.Navigator
      tabBar={Platform.OS === "web" ? (props) => <BuyerWebTabBar {...props} /> : undefined}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarPosition: Platform.OS === "web" ? "top" : "bottom",
        tabBarActiveTintColor: theme.primaryColor,
        tabBarInactiveTintColor: "#9CA3AF",
        title: route.name,
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name as keyof BuyerTabParamList]} color={color} size={size} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen
        name="Cart"
        component={CartScreen}
        options={{ tabBarBadge: cartCount > 0 ? cartCount : undefined }}
      />
      <Tab.Screen name="Orders" component={OrderHistoryScreen} options={{ title: "My Orders" }} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

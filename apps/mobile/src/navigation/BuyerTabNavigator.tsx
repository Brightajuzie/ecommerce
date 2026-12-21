import { Platform, useWindowDimensions } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { HomeScreen } from "../screens/buyer/HomeScreen";
import { CategoriesScreen } from "../screens/buyer/CategoriesScreen";
import { CartScreen } from "../screens/buyer/CartScreen";
import { OrderHistoryScreen } from "../screens/buyer/OrderHistoryScreen";
import { ProfileScreen } from "../screens/buyer/ProfileScreen";
import { CartApi } from "../api/endpoints";
import { useAuthStore } from "../store/authStore";
import { useGuestCartStore } from "../store/guestCartStore";
import { BottomBar } from "./BottomBar";
import { ResponsiveTabBar, WEB_NAV_BREAKPOINT } from "./ResponsiveTabBar";
import type { BuyerTabParamList } from "./types";

const Tab = createBottomTabNavigator<BuyerTabParamList>();

const TAB_ICONS = {
  Home: "home",
  Categories: "grid",
  Cart: "cart",
  Orders: "receipt",
  Profile: "person",
} as const satisfies Record<keyof BuyerTabParamList, keyof typeof Ionicons.glyphMap>;

export function BuyerTabNavigator() {
  const { width } = useWindowDimensions();
  // Wide web gets the site-style bar on top; phones (native and web) get a
  // bottom bar instead.
  const topBar = Platform.OS === "web" && width >= WEB_NAV_BREAKPOINT;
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
      tabBar={(props) => (topBar ? <ResponsiveTabBar {...props} /> : <BottomBar {...props} />)}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarPosition: topBar ? "top" : "bottom",
        title: route.name,
        tabBarIcon: ({ focused, color, size }) => {
          const icon = TAB_ICONS[route.name as keyof BuyerTabParamList];
          return <Ionicons name={focused ? icon : `${icon}-outline`} color={color} size={size} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Categories" component={CategoriesScreen} />
      <Tab.Screen
        name="Cart"
        component={CartScreen}
        options={{ tabBarBadge: cartCount > 0 ? cartCount : undefined }}
      />
      <Tab.Screen name="Orders" component={OrderHistoryScreen} options={{ title: "My Orders", tabBarLabel: "Orders" }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarLabel: "Account" }} />
    </Tab.Navigator>
  );
}

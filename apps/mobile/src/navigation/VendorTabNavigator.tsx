import { Platform } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { VendorDashboardScreen } from "../screens/vendor/VendorDashboardScreen";
import { MyProductsScreen } from "../screens/vendor/MyProductsScreen";
import { VendorOrdersScreen } from "../screens/vendor/VendorOrdersScreen";
import { WalletScreen } from "../screens/vendor/WalletScreen";
import { ProfileScreen } from "../screens/buyer/ProfileScreen";
import { useAuthStore } from "../store/authStore";
import { useTheme } from "../theme/ThemeContext";
import { ResponsiveTabBar } from "./ResponsiveTabBar";
import type { VendorTabParamList } from "./types";

const Tab = createBottomTabNavigator<VendorTabParamList>();

// "Home" leaves for the store's Home page, so the tab itself never opens.
const NoScreen = () => null;

const TAB_ICONS: Record<keyof VendorTabParamList, keyof typeof Ionicons.glyphMap> = {
  Dashboard: "grid",
  MyProducts: "cube",
  VendorOrders: "receipt",
  Wallet: "wallet",
  Profile: "person",
  StoreHome: "home",
};

export function VendorTabNavigator() {
  const theme = useTheme();
  const setViewAsBuyer = useAuthStore((s) => s.setViewAsBuyer);
  return (
    <Tab.Navigator
      tabBar={Platform.OS === "web" ? (props) => <ResponsiveTabBar {...props} /> : undefined}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarPosition: Platform.OS === "web" ? "top" : "bottom",
        tabBarActiveTintColor: theme.primaryColor,
        // Fallback so the browser tab title isn't the literal string
        // "undefined" on first load — the initially-focused tab (Dashboard)
        // has no explicit options.title of its own, and only this
        // screenOptions-level default applies before any tab press happens.
        title: route.name,
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name as keyof VendorTabParamList]} color={color} size={size} />
        ),
      })}
    >
      <Tab.Screen name="Dashboard" component={VendorDashboardScreen} />
      <Tab.Screen name="MyProducts" component={MyProductsScreen} options={{ title: "My Products" }} />
      <Tab.Screen name="VendorOrders" component={VendorOrdersScreen} options={{ title: "Orders" }} />
      <Tab.Screen name="Wallet" component={WalletScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
      <Tab.Screen
        name="StoreHome"
        component={NoScreen}
        options={{ title: "Home" }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            setViewAsBuyer(true);
          },
        }}
      />
    </Tab.Navigator>
  );
}

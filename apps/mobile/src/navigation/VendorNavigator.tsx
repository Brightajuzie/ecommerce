import { ActivityIndicator, View } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { VendorStatus } from "@ikaystores/shared";
import { VendorsApi } from "../api/endpoints";
import { VendorTabNavigator } from "./VendorTabNavigator";
import { ProductFormScreen } from "../screens/vendor/ProductFormScreen";
import { VendorPendingScreen } from "../screens/vendor/VendorPendingScreen";
import { LivenessCheckScreen } from "../screens/vendor/LivenessCheckScreen";
import { VendorChatScreen } from "../screens/vendor/VendorChatScreen";
import { IdentityVerificationScreen } from "../screens/buyer/IdentityVerificationScreen";
import { homeButtonLayout } from "./HomeButton";
import type { VendorStackParamList } from "./types";

const Stack = createNativeStackNavigator<VendorStackParamList>();

export function VendorNavigator() {
  const vendorProfileQuery = useQuery({ queryKey: ["vendorMe"], queryFn: VendorsApi.me });

  if (vendorProfileQuery.isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  const isApproved = vendorProfileQuery.data?.status === VendorStatus.APPROVED;

  // VendorPendingScreen is a real Stack.Screen (not rendered as a bare
  // component outside the navigator) so it can call navigation.navigate
  // to reach IdentityVerification/LivenessCheck — same navigator either
  // way, just a different set of screens depending on approval status.
  // Both verification screens sit outside the isApproved branch so an
  // already-approved vendor can still reach them later (e.g. from the
  // dashboard's post-5-products reminder banner), not just during
  // onboarding.
  return (
    <Stack.Navigator screenLayout={homeButtonLayout}>
      {isApproved ? (
        <>
          <Stack.Screen name="VendorTabs" component={VendorTabNavigator} options={{ headerShown: false }} />
          <Stack.Screen
            name="ProductForm"
            component={ProductFormScreen}
            options={{ headerShown: false }}
          />
        </>
      ) : (
        <Stack.Screen
          name="VendorPending"
          component={VendorPendingScreen}
          options={{ headerShown: false }}
        />
      )}
      <Stack.Screen
        name="IdentityVerification"
        component={IdentityVerificationScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="LivenessCheck"
        component={LivenessCheckScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="VendorChat" component={VendorChatScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

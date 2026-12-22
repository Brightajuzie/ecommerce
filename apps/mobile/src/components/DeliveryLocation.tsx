import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UsersApi } from "../api/endpoints";
import { useAuthStore } from "../store/authStore";
import { useTheme } from "../theme/ThemeContext";
import { useThemedStyles } from "../theme/useThemedStyles";

/**
 * "Delivering to" line in Home's header. Shows the shopper's default saved
 * address; tapping lists their addresses to switch the default. Addresses
 * are created at checkout, so with none saved there is nothing to pick yet.
 */
export function DeliveryLocation({
  onSignIn,
  onError,
}: {
  onSignIn: () => void;
  onError: (message: string) => void;
}) {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [open, setOpen] = useState(false);
  // Same query key/cache as CheckoutScreen.
  const addressesQuery = useQuery({
    queryKey: ["addresses"],
    queryFn: UsersApi.listAddresses,
    enabled: !!user,
  });
  const addresses = user ? (addressesQuery.data ?? []) : [];
  const current = addresses.find((a) => a.isDefault) ?? addresses[0];

  const setDefault = useMutation({
    mutationFn: (id: string) => UsersApi.updateAddress(id, { isDefault: true }),
    onSuccess: () => {
      setOpen(false);
      return queryClient.invalidateQueries({ queryKey: ["addresses"] });
    },
    onError: () => onError("Could not change your delivery address. Please try again."),
  });

  const styles = useThemedStyles((colors) => ({
    row: { flexDirection: "row" as const, alignItems: "center" as const, gap: 9, alignSelf: "flex-start" as const },
    text: { flexShrink: 1 },
    caption: { fontSize: 11.5, lineHeight: 14, color: colors.textMuted },
    value: { fontSize: 14.5, lineHeight: 19, fontWeight: "700" as const, color: colors.text },
    panel: { marginTop: 8, borderRadius: 12, overflow: "hidden" as const, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
    option: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 10,
      paddingHorizontal: 13,
      paddingVertical: 11,
    },
    optionText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.text },
    optionLabel: { fontWeight: "700" as const },
  }));

  const value = !user
    ? "Sign in to set your address"
    : current
      ? `${current.city}, ${current.state}`
      : addressesQuery.isSuccess
        ? "Add your address at checkout"
        : "Your address";
  const canPick = addresses.length > 1;

  return (
    <View>
      <Pressable
        style={styles.row}
        disabled={!!user && !canPick}
        onPress={() => (user ? setOpen((o) => !o) : onSignIn())}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Delivering to: ${value}`}
        accessibilityState={{ expanded: open }}
      >
        <Ionicons name="location-outline" size={20} color={theme.primaryColor} />
        <View style={styles.text}>
          <Text style={styles.caption}>Delivering to</Text>
          <Text style={styles.value} numberOfLines={1}>
            {value}
          </Text>
        </View>
        {(!user || canPick) && (
          <Ionicons name={!user ? "chevron-forward" : open ? "chevron-up" : "chevron-down"} size={16} color={theme.colors.text} />
        )}
      </Pressable>
      {open && canPick && (
        <View style={styles.panel}>
          {addresses.map((address) => (
            <Pressable
              key={address.id}
              style={styles.option}
              disabled={setDefault.isPending}
              onPress={() => (address.id === current?.id ? setOpen(false) : setDefault.mutate(address.id))}
              accessibilityRole="button"
              accessibilityState={{ selected: address.id === current?.id }}
            >
              <Ionicons
                name={address.id === current?.id ? "radio-button-on" : "radio-button-off"}
                size={18}
                color={theme.primaryColor}
              />
              <Text style={styles.optionText} numberOfLines={2}>
                <Text style={styles.optionLabel}>{address.label}</Text> · {address.line1}, {address.city}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

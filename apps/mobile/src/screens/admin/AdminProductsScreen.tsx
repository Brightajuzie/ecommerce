import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, Text, TextInput, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { ProductApprovalStatus } from "@ikaystores/shared";
import type { AdminProductDto, ReviewProductInput } from "@ikaystores/shared";
import { refreshProducts } from "../../api/cache";
import { AdminProductsApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/errorMessage";
import { FormInput } from "../../components/FormInput";
import { PrimaryButton } from "../../components/PrimaryButton";
import { StatusBanner } from "../../components/StatusBanner";
import { PENDING_PRODUCTS_FILTER, usePendingProductCount } from "../../hooks/usePendingProductCount";
import { useTheme } from "../../theme/ThemeContext";
import { useThemedStyles } from "../../theme/useThemedStyles";
import { optimizedImageUrl } from "../../utils/image";
import { LISTING_LABELS, listingColors, listingState } from "../../utils/listingState";
import type { AdminStackParamList, AdminTabParamList } from "../../navigation/types";

const MAX_CONTENT_WIDTH = 800;

type Filter = "all" | "pending" | "rejected";

const FILTER_PARAMS: Record<Filter, { status?: string; approvalStatus?: string }> = {
  all: {},
  pending: PENDING_PRODUCTS_FILTER,
  rejected: { approvalStatus: ProductApprovalStatus.REJECTED },
};

// Full edit access — tapping a row reuses the same ProductFormScreen
// vendors use for their own listings, since /products/:id now also
// accepts ADMIN/SUPER_ADMIN callers.
export function AdminProductsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const theme = useTheme();
  const route = useRoute<RouteProp<AdminTabParamList, "Products">>();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const pendingCount = usePendingProductCount();

  // Opened from the dashboard's "awaiting approval" card. The param is cleared
  // so the same card works again after switching filter here.
  const requestedFilter = route.params?.filter;
  useEffect(() => {
    if (!requestedFilter) return;
    setFilter(requestedFilter);
    navigation.setParams({ filter: undefined } as never);
  }, [requestedFilter, navigation]);

  const styles = useThemedStyles((colors) => ({
    container: { flex: 1, backgroundColor: colors.background, paddingTop: 60 },
    centeredColumn: { width: "100%" as const, maxWidth: MAX_CONTENT_WIDTH, alignSelf: "center" as const, paddingHorizontal: 16 },
    title: { fontSize: 26, fontWeight: "800" as const, color: colors.text, marginBottom: 16 },
    searchWrap: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      backgroundColor: colors.surface,
      borderRadius: 10,
      paddingHorizontal: 12,
      marginBottom: 16,
      shadowColor: "#000",
      shadowOpacity: colors.shadowOpacity,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    search: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.text,
    },
    filters: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 8, marginBottom: 16 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.surfaceAlt },
    chipActive: { backgroundColor: theme.primaryColor },
    chipText: { color: colors.textSecondary, fontWeight: "600" as const },
    chipTextActive: { color: "#fff" },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      marginBottom: 10,
      shadowColor: "#000",
      shadowOpacity: colors.shadowOpacity,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    review: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
    description: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
    photos: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 8 },
    photo: { width: 84, height: 84, borderRadius: 8, backgroundColor: colors.placeholderBg },
    actions: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 10 },
    action: { flexGrow: 1, minWidth: 120, maxWidth: 240 },
    rejection: { fontSize: 12, color: colors.danger, marginTop: 4 },
    loading: { marginTop: 40 },
    list: { paddingBottom: 24 },
    empty: { alignItems: "center" as const, marginTop: 40, gap: 8 },
    emptyText: { color: colors.textMuted },
    row: { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, padding: 12 },
    image: { width: 52, height: 52, borderRadius: 8, backgroundColor: colors.placeholderBg },
    rowBody: { flex: 1 },
    rowTitle: { fontSize: 15, fontWeight: "700" as const, color: colors.text },
    rowVendor: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    rowPrice: { fontSize: 13, color: colors.textSecondary, marginTop: 2, fontWeight: "600" as const },
    badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
    badgeText: { fontSize: 10, fontWeight: "700" as const },
  }));

  const productsQuery = useQuery({
    queryKey: ["adminProducts", filter, search],
    queryFn: () =>
      AdminProductsApi.browse({ ...FILTER_PARAMS[filter], search: search || undefined, pageSize: 100 }),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ product, ...input }: Pick<ReviewProductInput, "decision" | "reason"> & { product: AdminProductDto }) =>
      AdminProductsApi.review(product.id, { ...input, updatedAt: product.updatedAt }),
    onSuccess: (_, { product, decision }) => {
      setRejectingId(null);
      setReason("");
      setMessage({
        type: "success",
        text:
          decision === ProductApprovalStatus.APPROVED
            ? `"${product.title}" is approved and in the store.`
            : `"${product.title}" was rejected. The vendor can see your reason.`,
      });
    },
    onError: (error) =>
      setMessage({ type: "error", text: getErrorMessage(error, "Could not save your decision. Please try again.") }),
    // Also after an error: it usually means the product changed meanwhile.
    onSettled: () => refreshProducts(queryClient),
  });

  const selectFilter = (next: Filter) => {
    setFilter(next);
    setMessage(null);
    setRejectingId(null);
  };

  const filters: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "pending", label: `Awaiting approval (${pendingCount})` },
    { key: "rejected", label: "Rejected" },
  ];

  const renderReview = (item: AdminProductDto) => {
    const busy = reviewMutation.isPending;
    const deciding = busy && reviewMutation.variables?.product.id === item.id;
    return (
      <View style={styles.review}>
        <Text style={styles.description}>{item.description}</Text>
        {item.images.length > 1 && (
          <View style={styles.photos}>
            {item.images.map((uri) => (
              <Image key={uri} source={{ uri: optimizedImageUrl(uri, 170) }} style={styles.photo} />
            ))}
          </View>
        )}
        {rejectingId === item.id ? (
          <>
            <FormInput
              label="Reason (the vendor will see this)"
              value={reason}
              onChangeText={setReason}
              maxLength={500}
              autoCapitalize="sentences"
              placeholder="e.g. The photo doesn't match the product"
            />
            <View style={styles.actions}>
              <PrimaryButton
                title="Cancel"
                size="sm"
                variant="outline"
                style={styles.action}
                disabled={busy}
                onPress={() => setRejectingId(null)}
              />
              <PrimaryButton
                title="Reject product"
                size="sm"
                variant="danger"
                style={styles.action}
                disabled={busy || !reason.trim()}
                loading={deciding}
                onPress={() =>
                  reviewMutation.mutate({
                    product: item,
                    decision: ProductApprovalStatus.REJECTED,
                    reason: reason.trim(),
                  })
                }
              />
            </View>
          </>
        ) : (
          <View style={styles.actions}>
            <PrimaryButton
              title="Reject"
              size="sm"
              variant="outline"
              style={styles.action}
              disabled={busy}
              onPress={() => {
                setReason("");
                setRejectingId(item.id);
              }}
            />
            <PrimaryButton
              title="Approve"
              size="sm"
              style={styles.action}
              disabled={busy}
              loading={deciding}
              onPress={() => reviewMutation.mutate({ product: item, decision: ProductApprovalStatus.APPROVED })}
            />
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.centeredColumn}>
        <Text style={styles.title}>Products</Text>
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={theme.colors.textFaint} />
          <TextInput
            style={styles.search}
            placeholder="Search products..."
            placeholderTextColor={theme.colors.textFaint}
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <View style={styles.filters}>
          {filters.map(({ key, label }) => (
            <Pressable
              key={key}
              style={[styles.chip, filter === key && styles.chipActive]}
              onPress={() => selectFilter(key)}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === key }}
            >
              <Text style={[styles.chipText, filter === key && styles.chipTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {message && <StatusBanner type={message.type} message={message.text} />}
      </View>

      {productsQuery.isLoading ? (
        <ActivityIndicator style={styles.loading} color={theme.primaryColor} />
      ) : (
        <FlatList
          data={productsQuery.data?.data ?? []}
          keyExtractor={(item: AdminProductDto) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.centeredColumn}>
              <View style={styles.empty}>
                <Ionicons name="cube-outline" size={32} color={theme.colors.textFaint} />
                <Text style={styles.emptyText}>
                  {productsQuery.isError
                    ? "Couldn't load products. Check your connection and try again."
                    : filter === "pending" && !search
                      ? "Nothing is waiting for approval."
                      : "No products found."}
                </Text>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const state = listingState(item);
            const stateColors = listingColors(state, theme.colors);
            return (
              <View style={styles.centeredColumn}>
                <View style={styles.card}>
                  <Pressable
                    style={styles.row}
                    onPress={() => navigation.navigate("ProductForm", { productId: item.id })}
                  >
                    <Image source={{ uri: optimizedImageUrl(item.images[0], 110) }} style={styles.image} />
                    <View style={styles.rowBody}>
                      <Text numberOfLines={state === "IN_REVIEW" ? undefined : 1} style={styles.rowTitle}>
                        {item.title}
                      </Text>
                      <Text style={styles.rowVendor}>{item.vendor.businessName}</Text>
                      <Text style={styles.rowPrice}>
                        {item.currency} {Number(item.price).toLocaleString()} · {item.stock} in stock
                      </Text>
                      {state === "REJECTED" && item.rejectionReason ? (
                        <Text style={styles.rejection}>{item.rejectionReason}</Text>
                      ) : null}
                    </View>
                    <View style={[styles.badge, { backgroundColor: stateColors.bg }]}>
                      <Text style={[styles.badgeText, { color: stateColors.fg }]}>{LISTING_LABELS[state]}</Text>
                    </View>
                  </Pressable>
                  {state === "IN_REVIEW" && renderReview(item)}
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

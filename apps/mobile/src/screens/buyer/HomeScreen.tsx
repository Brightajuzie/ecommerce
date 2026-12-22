import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import {
  useIsFocused,
  useNavigation,
  useRoute,
  type CompositeNavigationProp,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CategoryDto, ProductDto } from "@ikaystores/shared";
import { UserRole } from "@ikaystores/shared";
import { CartApi, ProductsApi, CategoriesApi, NotificationsApi } from "../../api/endpoints";
import { AppDownloadBanner } from "../../components/AppDownloadBanner";
import { CategoryTile } from "../../components/CategoryTile";
import { DeliveryLocation } from "../../components/DeliveryLocation";
import { Footer } from "../../components/Footer";
import { PromoCard, ServiceStrip } from "../../components/HomePromos";
import { ProductCardSkeleton, Skeleton } from "../../components/SkeletonLoader";
import { SlideCarousel } from "../../components/SlideCarousel";
import { WEB_NAV_BREAKPOINT } from "../../navigation/ResponsiveTabBar";
import { useAuthStore } from "../../store/authStore";
import { useGuestCartStore } from "../../store/guestCartStore";
import { useTheme } from "../../theme/ThemeContext";
import { useThemedStyles } from "../../theme/useThemedStyles";
import { formatPrice } from "../../utils/format";
import { optimizedImageUrl } from "../../utils/image";
import type { BuyerStackParamList, BuyerTabParamList } from "../../navigation/types";

// Home is a tab screen but also navigates to stack-level screens (ProductDetail,
// Register) and sibling tabs (Orders) — a composite type is needed so both
// `navigate("Orders")` and `navigate("ProductDetail", {...})` type-check.
type HomeNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<BuyerTabParamList>,
  NativeStackNavigationProp<BuyerStackParamList>
>;

const LOW_STOCK_THRESHOLD = 5;
const TRENDING_COUNT = 10;
const DEAL_ROWS = 3;
const RESTOCK_COUNT = 10;
const MAX_CONTENT_WIDTH = 1200;
const PRODUCTS_PAGE_SIZE = 24;
const WAKING_NOTE_DELAY_MS = 4000;
const SIDE_MARGIN = 15;
const GRID_GAP = 12;
const NOTICE_MS = 3500;
// Long-lasting staples offered in the "Restock your kitchen" row.
const PANTRY = /rice|grain|bean|garri|flour|oil|spice|canned/i;

function columnsForWidth(width: number): number {
  if (width >= 1200) return 5;
  if (width >= 900) return 4;
  if (width >= 640) return 3;
  return 2;
}

export function HomeScreen() {
  const navigation = useNavigation<HomeNavigationProp>();
  const route = useRoute<RouteProp<BuyerTabParamList, "Home">>();
  const isFocused = useIsFocused();
  const queryClient = useQueryClient();
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);
  const viewAsBuyer = useAuthStore((s) => s.viewAsBuyer);
  const setViewAsBuyer = useAuthStore((s) => s.setViewAsBuyer);
  const guestItems = useGuestCartStore((s) => s.items);
  const guestAddItem = useGuestCartStore((s) => s.addItem);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const numColumns = columnsForWidth(windowWidth);
  // Wide web has the shared nav bar (logo, tabs, cart) above this screen;
  // phones have a bottom bar, so Home supplies the logo and cart itself.
  const hasTopNav = Platform.OS === "web" && windowWidth >= WEB_NAV_BREAKPOINT;
  const isPhoneWeb = Platform.OS === "web" && !hasTopNav;

  // Raw search value drives the input; debounced value drives the query so
  // we don't fire an API request on every single keystroke.
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const searchInputRef = useRef<TextInput>(null);
  const submitSearch = () => searchInputRef.current?.blur();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  // Forces the flat, all-products grid even with no search term or category
  // selected — otherwise that empty-filter state would fall through to the
  // storefront view further down.
  const [catalogueMode, setCatalogueMode] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);

  // Transient message for a failed/blocked add-to-cart. Rendered in-app
  // because Alert.alert is a no-op on web.
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // Set when a category is picked on the Categories tab. Cleared once
  // applied so picking the same one again still registers as a change.
  const requestedCategoryId = route.params?.categoryId;
  useEffect(() => {
    if (!requestedCategoryId) return;
    setSearch("");
    setDebouncedSearch("");
    setCatalogueMode(false);
    setCategoryId(requestedCategoryId);
    navigation.setParams({ categoryId: undefined });
  }, [requestedCategoryId, navigation]);

  const isAdmin =
    user?.role === UserRole.ADMIN ||
    user?.role === UserRole.SUPER_ADMIN ||
    user?.role === UserRole.EDITOR;
  const isVendor = user?.role === UserRole.VENDOR;

  const styles = useThemedStyles((colors, { scheme, primaryColor }) => {
    // The brand colour is too bright for a full-width dark-mode header.
    const headerColor = scheme === "dark" ? "#7E1D20" : primaryColor;
    return {
      container: { flex: 1, backgroundColor: scheme === "dark" ? colors.background : colors.surface },
      adminBar: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        paddingHorizontal: SIDE_MARGIN,
        paddingVertical: 8,
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        gap: 10,
      },
      adminBarText: { flex: 1, fontSize: 13, fontWeight: "600" as const, color: colors.text },
      adminBarButton: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: primaryColor,
      },
      adminBarButtonText: { color: "#fff", fontSize: 13, fontWeight: "700" as const },
      header: {
        backgroundColor: headerColor,
        zIndex: 10,
        borderBottomLeftRadius: 22,
        borderBottomRightRadius: 22,
        paddingBottom: 14,
      },
      headerInner: {
        width: "100%" as const,
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: "center" as const,
        paddingHorizontal: SIDE_MARGIN,
        paddingTop: 10,
        gap: 11,
      },
      headerInnerWide: { flexDirection: "row" as const, alignItems: "center" as const, gap: 24, paddingTop: 14 },
      headerTop: { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 },
      headerSpacer: { flex: 1 },
      logo: { width: 62, height: 42 },
      // An uploaded logo can be any colour, so it sits on white.
      logoCustom: { backgroundColor: "#fff", borderRadius: 8 },
      searchBar: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 10,
        height: 46,
        borderRadius: 13,
        paddingHorizontal: 14,
        backgroundColor: colors.surface,
      },
      searchBarWide: { flex: 1 },
      searchInput: {
        flex: 1,
        minWidth: 0,
        height: 46,
        // Below 16px iOS Safari zooms the page when the field is focused.
        fontSize: Platform.OS === "web" ? 16 : 15,
        color: colors.text,
        padding: 0,
        // The white field is the control; hide the browser's box around the inner input.
        ...(Platform.OS === "web" ? { outlineWidth: 0 } : null),
      },
      headerIcon: {
        width: 42,
        height: 42,
        borderRadius: 12,
        alignItems: "center" as const,
        justifyContent: "center" as const,
      },
      headerCart: { backgroundColor: "rgba(255,255,255,0.18)" },
      headerBadge: {
        position: "absolute" as const,
        top: 2,
        right: 1,
        minWidth: 17,
        height: 17,
        borderRadius: 9,
        paddingHorizontal: 4,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: "#fff",
      },
      headerBadgeText: { fontSize: 10, lineHeight: 13, fontWeight: "800" as const, color: headerColor },
      notificationDot: {
        position: "absolute" as const,
        top: 9,
        right: 10,
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: "#fff",
        borderWidth: 1.5,
        borderColor: headerColor,
      },
      list: { flex: 1 },
      listContent: {
        width: "100%" as const,
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: "center" as const,
      },
      sectionHeader: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "space-between" as const,
        gap: 10,
        paddingHorizontal: SIDE_MARGIN,
        marginTop: 24,
        marginBottom: 12,
      },
      sectionTitle: {
        flexShrink: 1,
        fontSize: 19,
        lineHeight: 24,
        fontWeight: "800" as const,
        letterSpacing: -0.3,
        color: colors.text,
      },
      sectionLink: { fontSize: 13.5, lineHeight: 18, fontWeight: "700" as const, color: primaryColor },
      row: { paddingHorizontal: SIDE_MARGIN, gap: 10 },
      rowWrapped: { flexDirection: "row" as const, flexWrap: "wrap" as const, rowGap: 16 },
      pressed: { opacity: 0.7 },
      card: {
        backgroundColor: colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 10,
      },
      rowCard: { width: 160 },
      gridRow: { paddingHorizontal: SIDE_MARGIN, gap: GRID_GAP, marginBottom: GRID_GAP },
      grid: {
        flexDirection: "row" as const,
        flexWrap: "wrap" as const,
        paddingHorizontal: SIDE_MARGIN,
        gap: GRID_GAP,
      },
      cardImage: {
        width: "100%" as const,
        aspectRatio: 1.15,
        borderRadius: 10,
        backgroundColor: colors.placeholderBg,
      },
      cardTitle: {
        marginTop: 9,
        minHeight: 36,
        fontSize: 14,
        lineHeight: 18,
        fontWeight: "600" as const,
        color: colors.text,
      },
      cardMeta: { marginTop: 2, minHeight: 17, fontSize: 12, lineHeight: 17, color: colors.textMuted },
      cardFooter: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "space-between" as const,
        gap: 4,
        minHeight: 40,
        marginTop: 5,
      },
      cardPrice: { flexShrink: 1, fontSize: 15, fontWeight: "800" as const, color: colors.text },
      addButton: {
        width: 40,
        height: 40,
        borderRadius: 11,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        backgroundColor: primaryColor,
      },
      soldOut: { fontSize: 11.5, fontWeight: "600" as const, color: colors.textMuted },
      stockBadge: {
        position: "absolute" as const,
        top: 16,
        left: 16,
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderRadius: 4,
        backgroundColor: primaryColor,
      },
      stockBadgeText: { color: "#fff", fontSize: 10, fontWeight: "700" as const },
      loadingMore: { marginVertical: 20 },
      skeletonRow: { flexDirection: "row" as const, flexWrap: "wrap" as const, paddingHorizontal: 10 },
      empty: { alignItems: "center" as const, marginVertical: 50, marginHorizontal: 24, gap: 12 },
      wakingNote: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 10,
        marginHorizontal: SIDE_MARGIN,
        marginTop: 16,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 14,
        backgroundColor: colors.surfaceAlt,
      },
      wakingText: { flex: 1, color: colors.textMuted, fontSize: 13.5, lineHeight: 19 },
      categorySkeleton: { width: 80, alignItems: "center" as const, gap: 8 },
      emptyText: { color: colors.textMuted, textAlign: "center" as const, lineHeight: 20 },
      retryButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, backgroundColor: primaryColor },
      retryButtonText: { color: "#fff", fontWeight: "700" as const, fontSize: 14 },
      floating: {
        position: "absolute" as const,
        left: 0,
        right: 0,
        bottom: 14,
        alignItems: "center" as const,
        gap: 8,
      },
      notice: {
        maxWidth: 340,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 8,
        backgroundColor: "#1F2328",
      },
      noticeText: { color: "#fff", fontSize: 13 },
      cartPill: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingHorizontal: 18,
        height: 44,
        borderRadius: 22,
        backgroundColor: primaryColor,
        shadowColor: "#000",
        shadowOpacity: 0.25,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 3 },
        elevation: 5,
      },
      cartPillText: { color: "#fff", fontSize: 14, fontWeight: "700" as const },
    };
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: CategoriesApi.list,
    retry: 1,
  });

  const unreadNotificationsQuery = useQuery({
    queryKey: ["notificationsUnreadCount"],
    queryFn: NotificationsApi.unreadCountMine,
    enabled: !!user,
    refetchInterval: 15000,
  });

  // debouncedSearch drives the query key — prevents an API call on every
  // keystroke while still feeling instant once the user pauses typing.
  const productsQuery = useInfiniteQuery({
    queryKey: ["products", debouncedSearch, categoryId],
    queryFn: ({ pageParam }) =>
      ProductsApi.browse({
        search: debouncedSearch || undefined,
        categoryId,
        page: pageParam,
        pageSize: PRODUCTS_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page * lastPage.pageSize < lastPage.total ? lastPage.page + 1 : undefined,
    // The API client already retries each request while a sleeping server
    // wakes up (see api/client.ts), so one more retry here is enough.
    retry: 1,
  });

  // The free-tier API sleeps when idle and can take up to a minute to wake.
  // After a few seconds of loading, say so, so the shop doesn't look broken.
  const isFirstLoad = productsQuery.isLoading || categoriesQuery.isLoading;
  const [isWaking, setIsWaking] = useState(false);
  useEffect(() => {
    if (!isFirstLoad) {
      setIsWaking(false);
      return;
    }
    const timer = setTimeout(() => setIsWaking(true), WAKING_NOTE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isFirstLoad]);
  const loadFailed = productsQuery.isError || (categoriesQuery.isError && !categoriesQuery.data);
  const retryLoad = () => {
    if (productsQuery.isError) productsQuery.refetch();
    if (categoriesQuery.isError) categoriesQuery.refetch();
  };

  const products = useMemo(
    () => productsQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [productsQuery.data],
  );
  const categories = categoriesQuery.data ?? [];

  const loadMoreProducts = useCallback(() => {
    if (productsQuery.hasNextPage && !productsQuery.isFetchingNextPage) {
      productsQuery.fetchNextPage();
    }
  }, [productsQuery]);

  // With no active filter, group the full catalog into per-category rows
  // (grocery-app style browsing); a selected category, search term, or the
  // "View All" catalogue view instead shows a single flat grid.
  // Use debouncedSearch so the view doesn't switch layout mid-keystroke.
  const isFiltering = Boolean(debouncedSearch || categoryId || catalogueMode);

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setCategoryId(undefined);
    setCatalogueMode(false);
    setShowAllCategories(false);
  };

  // The nav bar's logo presses the Home tab via the same tabPress mechanism
  // as a real tap on the "Home" tab item (see ResponsiveTabBar's Brand
  // button) — React Navigation delivers that event here regardless of
  // whether Home is already focused, so this is what makes "click the logo"
  // actually take you back to a clean, unfiltered Home rather than leaving
  // whatever search/category/catalogue state was active untouched.
  useEffect(() => {
    return navigation.addListener("tabPress", () => {
      clearFilters();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  const productsByCategory = useMemo(() => {
    const grouped = new Map<string, ProductDto[]>();
    for (const product of products) {
      const list = grouped.get(product.categoryId);
      if (list) {
        list.push(product);
      } else {
        grouped.set(product.categoryId, [product]);
      }
    }
    return categories
      .map((category) => ({ category, items: grouped.get(category.id) ?? [] }))
      .filter((section) => section.items.length > 0);
  }, [products, categories]);

  // No product appears in more than one of these rows. Restock picks before
  // trending because only pantry items qualify for it.
  const { deals, trending, restock } = useMemo(() => {
    const inStock = products.filter((p) => p.stock > 0);
    const dealCount = numColumns * DEAL_ROWS;
    const rest = inStock.slice(dealCount);
    const pantryIds = new Set(categories.filter((c) => PANTRY.test(c.name)).map((c) => c.id));
    const restock = rest.filter((p) => pantryIds.has(p.categoryId)).slice(0, RESTOCK_COUNT);
    return {
      deals: inStock.slice(0, dealCount),
      trending: rest.filter((p) => !restock.includes(p)).slice(0, TRENDING_COUNT),
      restock,
    };
  }, [products, categories, numColumns]);

  // Same query key/cache as CartScreen and the nav badge.
  const cartQuery = useQuery({ queryKey: ["cart"], queryFn: CartApi.get, enabled: !!user });
  const cartItems = user ? (cartQuery.data?.items ?? []) : guestItems;
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const showCartPill = isPhoneWeb && cartCount > 0;

  const addToCart = useMutation({
    mutationFn: (product: ProductDto) => CartApi.addItem({ productId: product.id, quantity: 1 }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
    onError: (error: any) => {
      const message = error?.response?.data?.message;
      setNotice(typeof message === "string" ? message : "Could not add to cart. Please try again.");
    },
  });

  const handleAdd = (product: ProductDto) => {
    const inCart = cartItems.find((item) => item.productId === product.id)?.quantity ?? 0;
    if (inCart >= product.stock) {
      setNotice(`Only ${product.stock} in stock, and you have them all in your cart.`);
    } else if (user) {
      addToCart.mutate(product);
    } else {
      guestAddItem(product, 1);
    }
  };

  const openCatalogue = () => {
    clearFilters();
    setCatalogueMode(true);
  };

  const renderSectionHeader = (title: string, link: string, onPress: () => void) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle} numberOfLines={1}>
        {title}
      </Text>
      {link !== "" && (
        <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button">
          <Text style={styles.sectionLink}>{link}</Text>
        </Pressable>
      )}
    </View>
  );

  const categoryTiles = categories.map((item: CategoryDto, i) => (
    <CategoryTile
      key={item.id}
      category={item}
      index={i}
      active={categoryId === item.id}
      onPress={() => {
        setCatalogueMode(false);
        setCategoryId(categoryId === item.id ? undefined : item.id);
      }}
    />
  ));

  // Rendered inside both lists' ListHeaderComponent so it scrolls away with
  // the content — only the logo/search header stays pinned.
  const categoriesSection = categoriesQuery.isLoading ? (
    <>
      {renderSectionHeader("Shop by category", "", () => {})}
      <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={styles.categorySkeleton}>
            <Skeleton width={72} height={72} borderRadius={36} />
            <Skeleton width={56} height={12} />
          </View>
        ))}
      </ScrollView>
    </>
  ) : categories.length > 0 && (
    <>
      {renderSectionHeader(
        "Shop by category",
        showAllCategories ? "Show less" : "See all",
        () => setShowAllCategories((open) => !open),
      )}
      {showAllCategories ? (
        <View style={[styles.row, styles.rowWrapped]}>{categoryTiles}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {categoryTiles}
        </ScrollView>
      )}
    </>
  );

  const renderProductCard = (item: ProductDto, cardStyle: object, imageWidth: number) => (
    <Pressable
      key={item.id}
      style={({ pressed }) => [styles.card, cardStyle, pressed && styles.pressed]}
      onPress={() => navigation.navigate("ProductDetail", { productId: item.id })}
    >
      <Image source={{ uri: optimizedImageUrl(item.images[0], imageWidth) }} style={styles.cardImage} />
      {item.stock > 0 && item.stock <= LOW_STOCK_THRESHOLD && (
        <View style={styles.stockBadge}>
          <Text style={styles.stockBadgeText}>Only {item.stock} left</Text>
        </View>
      )}
      <Text numberOfLines={2} style={styles.cardTitle}>
        {item.title.trim()}
      </Text>
      {/* Some listings store a bare number ("0.5"), which means nothing
          without its unit. */}
      <Text numberOfLines={1} style={styles.cardMeta}>
        {item.weight && /[a-z]/i.test(item.weight) ? item.weight : (item.brand ?? "")}
      </Text>
      <View style={styles.cardFooter}>
        <Text style={styles.cardPrice} numberOfLines={1}>
          {formatPrice(item.price, item.currency)}
        </Text>
        {item.stock > 0 ? (
          <Pressable
            style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
            onPress={(event) => {
              event.stopPropagation();
              handleAdd(item);
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`Add ${item.title.trim()} to cart`}
          >
            <Ionicons name="add" size={24} color="#fff" />
          </Pressable>
        ) : (
          <Text style={styles.soldOut}>Sold out</Text>
        )}
      </View>
    </Pressable>
  );

  const renderProductRow = (items: ProductDto[]) => (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(item) => item.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      renderItem={({ item }) => renderProductCard(item, styles.rowCard, 400)}
    />
  );

  const refreshControl = (
    <RefreshControl
      refreshing={productsQuery.isRefetching && !productsQuery.isFetchingNextPage}
      onRefresh={() => productsQuery.refetch()}
      tintColor={theme.primaryColor}
      colors={[theme.primaryColor]}
    />
  );

  const listFooter = (
    <>
      {productsQuery.isFetchingNextPage && (
        <ActivityIndicator style={styles.loadingMore} color={theme.primaryColor} />
      )}
      {!isFiltering && <AppDownloadBanner />}
      <Footer extraBottomSpace={showCartPill ? 48 : 0} />
    </>
  );

  const wakingNote = isWaking && (
    <View style={styles.wakingNote} accessibilityLiveRegion="polite">
      <ActivityIndicator size="small" color={theme.primaryColor} />
      <Text style={styles.wakingText}>Waking up the store. This can take up to a minute.</Text>
    </View>
  );

  const loadingState = (
    <>
      {wakingNote}
      <View style={styles.skeletonRow}>
        {Array.from({ length: numColumns * 2 }).map((_, i) => (
          <ProductCardSkeleton key={i} style={{ maxWidth: `${100 / numColumns - 3}%`, minWidth: 140 }} />
        ))}
      </View>
    </>
  );

  const errorState = (
    <View style={styles.empty}>
      <Ionicons name="cloud-offline-outline" size={36} color={theme.colors.textFaint} />
      <Text style={styles.emptyText}>Couldn't load products. Check your connection and try again.</Text>
      <Pressable style={styles.retryButton} onPress={retryLoad} accessibilityRole="button">
        <Text style={styles.retryButtonText}>Try Again</Text>
      </Pressable>
    </View>
  );

  // The storefront shows loading and error states near the top (see its
  // ListHeaderComponent), so its empty slot is only for a genuinely empty shop.
  const storefrontEmpty = isFirstLoad || loadFailed ? null : (
    <View style={styles.empty}>
      <Ionicons name="basket-outline" size={32} color={theme.colors.textFaint} />
      <Text style={styles.emptyText}>No products found.</Text>
    </View>
  );

  const listEmpty = productsQuery.isLoading ? (
    loadingState
  ) : productsQuery.isError ? (
    errorState
  ) : (
    <View style={styles.empty}>
      <Ionicons name="basket-outline" size={32} color={theme.colors.textFaint} />
      <Text style={styles.emptyText}>No products found.</Text>
    </View>
  );

  // Fixed column width (rather than flex) so a short last row doesn't stretch.
  const gridCardWidth =
    (Math.min(windowWidth, MAX_CONTENT_WIDTH) - SIDE_MARGIN * 2 - GRID_GAP * (numColumns - 1)) / numColumns;

  const unreadCount = unreadNotificationsQuery.data ?? 0;
  const headerIcons = (
    <>
      {/* Guests have no notifications until they have an account. */}
      <Pressable
        style={styles.headerIcon}
        onPress={() => (user ? navigation.navigate("Notifications") : navigation.navigate("Login"))}
        accessibilityRole="button"
        accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
      >
        <Ionicons name="notifications-outline" size={24} color="#fff" />
        {unreadCount > 0 && <View style={styles.notificationDot} />}
      </Pressable>
      <Pressable
        style={styles.headerIcon}
        onPress={() => navigation.navigate("Profile")}
        accessibilityRole="button"
        accessibilityLabel="Account"
      >
        <Ionicons name="person-outline" size={23} color="#fff" />
      </Pressable>
      {!hasTopNav && (
        <Pressable
          style={[styles.headerIcon, styles.headerCart]}
          onPress={() => navigation.navigate("Cart")}
          accessibilityRole="button"
          accessibilityLabel={`Cart, ${cartCount} items`}
        >
          <Ionicons name="cart-outline" size={24} color="#fff" />
          {cartCount > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{cartCount}</Text>
            </View>
          )}
        </Pressable>
      )}
    </>
  );

  return (
    <View style={styles.container}>
      {/* Light icons over the red header; App's own bar applies elsewhere. */}
      {isFocused && <StatusBar style="light" />}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        {/* Shown when staff browse the live storefront, with a one-tap way
            back to their dashboard. */}
        {(isAdmin || isVendor) && viewAsBuyer && (
          <View style={styles.adminBar}>
            <Ionicons name="shield-checkmark" size={16} color={theme.primaryColor} />
            <Text style={styles.adminBarText} numberOfLines={1}>
              Viewing live store
            </Text>
            <Pressable
              style={styles.adminBarButton}
              onPress={() => setViewAsBuyer(false)}
              accessibilityRole="button"
              accessibilityLabel="Go to Dashboard"
            >
              <Ionicons name="grid" size={14} color="#fff" />
              <Text style={styles.adminBarButtonText}>Dashboard</Text>
            </Pressable>
          </View>
        )}
        <View style={[styles.headerInner, hasTopNav && styles.headerInnerWide]}>
          {!hasTopNav && (
            <View style={styles.headerTop}>
              <Pressable onPress={clearFilters} accessibilityRole="button" accessibilityLabel="Ikaystores Home">
                <Image
                  source={theme.logoUrl ? { uri: theme.logoUrl } : require("../../../assets/logo-white.png")}
                  style={[styles.logo, theme.logoUrl ? styles.logoCustom : null]}
                  resizeMode="contain"
                />
              </Pressable>
              <View style={styles.headerSpacer} />
              {headerIcons}
            </View>
          )}
          <DeliveryLocation onSignIn={() => navigation.navigate("Login")} onError={setNotice} />
          <View style={[styles.searchBar, hasTopNav && styles.searchBarWide]}>
            <Pressable onPress={submitSearch} hitSlop={8} accessibilityRole="button" accessibilityLabel="Search">
              <Ionicons name="search-outline" size={20} color={theme.colors.textSecondary} />
            </Pressable>
            <TextInput
              ref={searchInputRef}
              style={styles.searchInput}
              placeholder="Search rice, beans, palm oil..."
              placeholderTextColor={theme.colors.textMuted}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              onSubmitEditing={submitSearch}
              accessibilityLabel="Search products"
            />
            {search.length > 0 && (
              <Pressable
                onPress={() => {
                  setSearch("");
                  setDebouncedSearch("");
                }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close-circle" size={18} color={theme.colors.textFaint} />
              </Pressable>
            )}
          </View>
          {hasTopNav && <View style={styles.headerTop}>{headerIcons}</View>}
        </View>
      </View>

      {isFiltering ? (
        <FlatList
          key={`grid-${numColumns}`}
          style={styles.list}
          data={products}
          keyExtractor={(item: ProductDto) => item.id}
          numColumns={numColumns}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <>
              {categoriesSection}
              {renderSectionHeader(
                debouncedSearch
                  ? `Results for "${debouncedSearch}"`
                  : (categories.find((c) => c.id === categoryId)?.name ?? "Full catalogue"),
                "Back",
                clearFilters,
              )}
            </>
          }
          refreshControl={refreshControl}
          renderItem={({ item }) => renderProductCard(item, { width: gridCardWidth }, 500)}
          onEndReached={loadMoreProducts}
          onEndReachedThreshold={0.5}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          ListFooterComponent={listFooter}
          ListEmptyComponent={listEmpty}
        />
      ) : (
        <FlatList
          key="storefront"
          style={styles.list}
          data={productsByCategory}
          keyExtractor={(section) => section.category.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <>
              {categoriesSection}
              <PromoCard onPress={openCatalogue} />
              <ServiceStrip />
              {isFirstLoad ? loadingState : loadFailed && errorState}
              {deals.length > 0 && (
                <>
                  {renderSectionHeader("Today's deals", "See all", openCatalogue)}
                  <View style={styles.grid}>
                    {deals.map((item) => renderProductCard(item, { width: gridCardWidth }, 500))}
                  </View>
                </>
              )}
              <SlideCarousel />
              {trending.length > 0 && (
                <>
                  {renderSectionHeader("Trending Local Finds", "See all", openCatalogue)}
                  {renderProductRow(trending)}
                </>
              )}
              {restock.length > 0 && (
                <>
                  {renderSectionHeader("Restock your kitchen", "See all", openCatalogue)}
                  {renderProductRow(restock)}
                </>
              )}
            </>
          }
          refreshControl={refreshControl}
          renderItem={({ item: section }) => (
            <>
              {renderSectionHeader(section.category.name, "See all", () => setCategoryId(section.category.id))}
              {renderProductRow(section.items)}
            </>
          )}
          onEndReached={loadMoreProducts}
          onEndReachedThreshold={0.5}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          ListFooterComponent={listFooter}
          ListEmptyComponent={storefrontEmpty}
        />
      )}

      <View style={styles.floating} pointerEvents="box-none">
        {notice && (
          <View style={styles.notice} accessibilityLiveRegion="polite">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        )}
        {showCartPill && (
          <Pressable
            style={styles.cartPill}
            onPress={() => navigation.navigate("Cart")}
            accessibilityRole="button"
            accessibilityLabel={`View cart, ${cartCount} items`}
          >
            <Ionicons name="cart" size={18} color="#fff" />
            <Text style={styles.cartPillText}>View cart ({cartCount})</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

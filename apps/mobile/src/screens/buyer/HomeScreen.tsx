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
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, type CompositeNavigationProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CategoryDto, ProductDto } from "@ikaystores/shared";
import { UserRole } from "@ikaystores/shared";
import { CartApi, ProductsApi, CategoriesApi, NotificationsApi } from "../../api/endpoints";
import { AppDownloadBanner } from "../../components/AppDownloadBanner";
import { CategoryArt } from "../../components/CategoryArt";
import { Footer } from "../../components/Footer";
import { ProductCardSkeleton } from "../../components/SkeletonLoader";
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
const MAX_CONTENT_WIDTH = 1200;
const PRODUCTS_PAGE_SIZE = 24;
const SIDE_MARGIN = 15;
const NOTICE_MS = 3500;

function columnsForWidth(width: number): number {
  if (width >= 1200) return 5;
  if (width >= 900) return 4;
  if (width >= 640) return 3;
  return 2;
}

export function HomeScreen() {
  const navigation = useNavigation<HomeNavigationProp>();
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
  // Wide web keeps the shared nav bar (logo, tabs, cart) above this screen;
  // phone-sized web hides it, so Home supplies those pieces itself.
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

  const isAdmin =
    user?.role === UserRole.ADMIN ||
    user?.role === UserRole.SUPER_ADMIN ||
    user?.role === UserRole.EDITOR;
  const isVendor = user?.role === UserRole.VENDOR;

  const styles = useThemedStyles((colors, { scheme, primaryColor, accentColor }) => {
    const cardShadow = {
      shadowColor: "#000",
      shadowOpacity: scheme === "dark" ? 0.4 : 0.1,
      shadowRadius: 3,
      shadowOffset: { width: 0, height: 1 },
      elevation: 2,
    };
    const canvas = scheme === "dark" ? colors.background : "#EEEFF1";
    return {
      container: { flex: 1, backgroundColor: canvas },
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
      header: { backgroundColor: colors.surface, zIndex: 10, ...cardShadow },
      headerInner: {
        width: "100%" as const,
        maxWidth: MAX_CONTENT_WIDTH,
        alignSelf: "center" as const,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        height: 56,
        paddingHorizontal: SIDE_MARGIN,
      },
      logo: { width: 53, height: 39, marginRight: 15 },
      searchBar: {
        flex: 1,
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        height: 35,
        borderRadius: 18,
        paddingHorizontal: 13,
        backgroundColor: scheme === "dark" ? colors.surfaceAlt : "#EEEFF1",
      },
      searchInput: {
        flex: 1,
        minWidth: 0,
        height: 35,
        fontSize: 12.5,
        color: colors.text,
        padding: 0,
        // The pill is the field; hide the browser's box around the inner input.
        ...(Platform.OS === "web" ? { outlineWidth: 0 } : null),
      },
      headerIcon: { marginLeft: 13 },
      notificationDot: {
        position: "absolute" as const,
        top: 1,
        right: 2,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: primaryColor,
        borderWidth: 1,
        borderColor: colors.surface,
      },
      list: { flex: 1 },
      listContent: {
        paddingBottom: 24,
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
        marginTop: 21,
        marginBottom: 9,
      },
      sectionTitle: {
        flexShrink: 1,
        fontSize: 16,
        lineHeight: 20,
        fontWeight: "700" as const,
        letterSpacing: -0.1,
        color: colors.text,
      },
      sectionLink: { fontSize: 11.5, lineHeight: 16, color: colors.text },
      row: { paddingHorizontal: SIDE_MARGIN, paddingBottom: 5, gap: 8 },
      rowWrapped: { flexDirection: "row" as const, flexWrap: "wrap" as const },
      categoryTile: {
        width: 83,
        height: 112,
        borderRadius: 8,
        alignItems: "center" as const,
        paddingTop: 10,
        // Illustrations are on white, so tiles stay white in dark mode too.
        backgroundColor: "#fff",
        borderWidth: 1,
        borderColor: "#fff",
        ...cardShadow,
      },
      categoryTileActive: { borderColor: primaryColor },
      categoryLabel: {
        marginTop: 5,
        paddingHorizontal: 3,
        fontSize: 12,
        lineHeight: 15,
        fontWeight: "600" as const,
        color: "#111111",
        textAlign: "center" as const,
      },
      pressed: { opacity: 0.7 },
      card: { backgroundColor: colors.surface, borderRadius: 8, padding: 7, ...cardShadow },
      rowCard: { width: 125 },
      gridRow: { paddingHorizontal: SIDE_MARGIN, gap: 8, marginBottom: 8 },
      cardImage: {
        width: "100%" as const,
        aspectRatio: 166 / 120,
        borderRadius: 4,
        backgroundColor: colors.placeholderBg,
      },
      cardTitle: { marginTop: 5, minHeight: 30, fontSize: 12, lineHeight: 15, color: colors.text },
      cardFooter: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "space-between" as const,
        gap: 4,
        marginTop: 3,
      },
      cardPrice: { flexShrink: 1, fontSize: 13, fontWeight: "700" as const, color: colors.text },
      addButton: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        justifyContent: "center" as const,
        gap: 4,
        height: 19,
        paddingLeft: 6,
        paddingRight: 4,
        borderRadius: 5,
        borderWidth: 1,
        borderColor: primaryColor + "80",
        backgroundColor: accentColor ?? colors.dangerSubtle,
      },
      addButtonText: {
        fontSize: 9.5,
        lineHeight: 13,
        fontWeight: "600" as const,
        color: scheme === "dark" ? "#fff" : primaryColor,
      },
      soldOut: { fontSize: 9.5, fontWeight: "600" as const, color: colors.textMuted },
      stockBadge: {
        position: "absolute" as const,
        top: 11,
        left: 11,
        paddingHorizontal: 5,
        paddingVertical: 2,
        borderRadius: 4,
        backgroundColor: primaryColor,
      },
      stockBadgeText: { color: "#fff", fontSize: 9, fontWeight: "700" as const },
      loadingMore: { marginVertical: 20 },
      skeletonRow: { flexDirection: "row" as const, flexWrap: "wrap" as const, paddingHorizontal: 10 },
      empty: { alignItems: "center" as const, marginVertical: 50, marginHorizontal: 24, gap: 12 },
      emptyText: { color: colors.textMuted, textAlign: "center" as const, lineHeight: 20 },
      retryButton: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, backgroundColor: primaryColor },
      retryButtonText: { color: "#fff", fontWeight: "700" as const, fontSize: 14 },
      floating: {
        position: "absolute" as const,
        left: 0,
        right: 0,
        bottom: insets.bottom + 16,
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
  });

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

  const trending = useMemo(
    () => products.filter((p) => p.stock > 0).slice(0, TRENDING_COUNT),
    [products],
  );

  // Same query key/cache as CartScreen and the nav badge.
  const cartQuery = useQuery({ queryKey: ["cart"], queryFn: CartApi.get, enabled: !!user });
  const cartItems = user ? (cartQuery.data?.items ?? []) : guestItems;
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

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
      <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button">
        <Text style={styles.sectionLink}>{link}</Text>
      </Pressable>
    </View>
  );

  const categoryTiles = categories.map((item: CategoryDto) => {
    const active = categoryId === item.id;
    return (
      <Pressable
        key={item.id}
        onPress={() => {
          setCatalogueMode(false);
          setCategoryId(active ? undefined : item.id);
        }}
        style={({ pressed }) => [
          styles.categoryTile,
          active && styles.categoryTileActive,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={item.name}
        accessibilityState={{ selected: active }}
      >
        <CategoryArt name={item.name} size={60} />
        <Text numberOfLines={2} style={styles.categoryLabel}>
          {item.name.replace(/ Foods$/, "")}
        </Text>
      </Pressable>
    );
  });

  // Rendered inside both lists' ListHeaderComponent so it scrolls away with
  // the content — only the logo/search header stays pinned.
  const categoriesSection = categories.length > 0 && (
    <>
      {renderSectionHeader(
        "Categories",
        showAllCategories ? "Show Less" : "View All Categories",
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
            <Text style={styles.addButtonText}>Add</Text>
            <Ionicons name="add-circle" size={14} color={theme.primaryColor} />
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
      renderItem={({ item }) => renderProductCard(item, styles.rowCard, 330)}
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
      <Footer />
    </>
  );

  const listEmpty = productsQuery.isLoading ? (
    <View style={styles.skeletonRow}>
      {Array.from({ length: numColumns * 2 }).map((_, i) => (
        <ProductCardSkeleton key={i} style={{ maxWidth: `${100 / numColumns - 3}%`, minWidth: 140 }} />
      ))}
    </View>
  ) : productsQuery.isError ? (
    <View style={styles.empty}>
      <Ionicons name="cloud-offline-outline" size={36} color={theme.colors.textFaint} />
      <Text style={styles.emptyText}>Couldn't load products. Check your connection and try again.</Text>
      <Pressable style={styles.retryButton} onPress={() => productsQuery.refetch()}>
        <Text style={styles.retryButtonText}>Try Again</Text>
      </Pressable>
    </View>
  ) : (
    <View style={styles.empty}>
      <Ionicons name="basket-outline" size={32} color={theme.colors.textFaint} />
      <Text style={styles.emptyText}>No products found.</Text>
    </View>
  );

  // Fixed column width (rather than flex) so a short last row doesn't stretch.
  const gridCardWidth =
    (Math.min(windowWidth, MAX_CONTENT_WIDTH) - SIDE_MARGIN * 2 - 8 * (numColumns - 1)) / numColumns;

  return (
    <View style={styles.container}>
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
        <View style={styles.headerInner}>
          {!hasTopNav && (
            <Pressable onPress={clearFilters} accessibilityRole="button" accessibilityLabel="Ikaystores Home">
              <Image
                source={theme.logoUrl ? { uri: theme.logoUrl } : require("../../../assets/logo-red.png")}
                style={styles.logo}
                resizeMode="contain"
              />
            </Pressable>
          )}
          <View style={styles.searchBar}>
            <Pressable onPress={submitSearch} hitSlop={8} accessibilityRole="button" accessibilityLabel="Search">
              <Ionicons name="search-outline" size={18} color={theme.colors.textMuted} />
            </Pressable>
            <TextInput
              ref={searchInputRef}
              style={styles.searchInput}
              placeholder="Search for fresh groceries..."
              placeholderTextColor={theme.colors.textMuted}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              onSubmitEditing={submitSearch}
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
                <Ionicons name="close-circle" size={17} color={theme.colors.textFaint} />
              </Pressable>
            )}
          </View>
          {/* Guests have no notifications until they have an account. */}
          <Pressable
            style={styles.headerIcon}
            onPress={() => (user ? navigation.navigate("Notifications") : navigation.navigate("Login"))}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={23} color={theme.primaryColor} />
            {(unreadNotificationsQuery.data ?? 0) > 0 && <View style={styles.notificationDot} />}
          </Pressable>
          <Pressable
            style={styles.headerIcon}
            onPress={() => navigation.navigate("Profile")}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Account"
          >
            <MaterialCommunityIcons name="account-circle-outline" size={26} color={theme.primaryColor} />
          </Pressable>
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
              <SlideCarousel />
              {categoriesSection}
              {trending.length > 0 && (
                <>
                  {renderSectionHeader("Trending Local Finds", "View All Categories", openCatalogue)}
                  {renderProductRow(trending)}
                </>
              )}
              <AppDownloadBanner />
            </>
          }
          refreshControl={refreshControl}
          renderItem={({ item: section }) => (
            <>
              {renderSectionHeader(section.category.name, "See All", () => setCategoryId(section.category.id))}
              {renderProductRow(section.items)}
            </>
          )}
          onEndReached={loadMoreProducts}
          onEndReachedThreshold={0.5}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          ListFooterComponent={listFooter}
          ListEmptyComponent={listEmpty}
        />
      )}

      <View style={styles.floating} pointerEvents="box-none">
        {notice && (
          <View style={styles.notice} accessibilityLiveRegion="polite">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        )}
        {/* Phone web has no tab bar here, so this is the way to the cart. */}
        {isPhoneWeb && cartCount > 0 && (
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

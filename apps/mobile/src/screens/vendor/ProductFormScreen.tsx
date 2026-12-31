import { useEffect, useState } from "react";
import { Alert, Image, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useRoute, useNavigation, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { ProductApprovalStatus, ProductStatus, UserRole } from "@ikaystores/shared";
import { refreshProducts } from "../../api/cache";
import { ProductsApi, CategoriesApi, VendorsApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/errorMessage";
import { pickAndUploadImage, uploadWebFile, ImagePickerCancelledError } from "../../api/upload";
import { FormInput } from "../../components/FormInput";
import { PrimaryButton } from "../../components/PrimaryButton";
import { StatusBanner } from "../../components/StatusBanner";
import { UploadProgressBar } from "../../components/UploadProgressBar";
import { WebFileInputOverlay } from "../../components/WebFileInputOverlay";
import { useAuthStore } from "../../store/authStore";
import { useTheme } from "../../theme/ThemeContext";
import { useThemedStyles } from "../../theme/useThemedStyles";
import { optimizedImageUrl } from "../../utils/image";
import { useUploadFeedback } from "../../hooks/useUploadFeedback";

const MAX_CONTENT_WIDTH = 700;
// At least 1 so a listing is never imageless, capped at 4 to keep listings
// quick to browse/upload — matches createProductSchema in
// packages/shared/src/schemas/product.ts and CreateProductDto on the API.
const MIN_PRODUCT_IMAGES = 1;
const MAX_PRODUCT_IMAGES = 4;

// Reused from both VendorStackParamList and AdminStackParamList (identical
// "ProductForm" route shape in both) — admin can fully edit any vendor's
// product via the same backend endpoint, which now also accepts ADMIN/
// SUPER_ADMIN callers. Typed against a minimal shared shape instead of
// either specific param list so it isn't coupled to one navigator.
type ProductFormParamList = { ProductForm: { productId?: string } | undefined };

export function ProductFormScreen() {
  const route = useRoute<RouteProp<ProductFormParamList, "ProductForm">>();
  const navigation = useNavigation<NativeStackNavigationProp<ProductFormParamList>>();
  const queryClient = useQueryClient();
  const theme = useTheme();
  const productId = route.params?.productId;
  const isVendor = useAuthStore((s) => s.user?.role === UserRole.VENDOR);

  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: CategoriesApi.list });
  const productQuery = useQuery({
    queryKey: ["product", productId],
    queryFn: () => ProductsApi.findOne(productId as string),
    enabled: !!productId,
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [weight, setWeight] = useState("");
  const [brand, setBrand] = useState("");
  const [sku, setSku] = useState("");
  const [images, setImages] = useState<string[]>([]);
  // Admins add products on behalf of a shop, so they pick which one.
  const needsShop = !isVendor && !productId;
  const vendorsQuery = useQuery({
    queryKey: ["vendors"],
    queryFn: VendorsApi.listApproved,
    enabled: needsShop,
  });
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [status, setStatus] = useState<ProductStatus>(ProductStatus.ACTIVE);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  // Error AND success feedback are rendered inline via <StatusBanner> rather
  // than Alert.alert — on web, Alert.alert can be silently suppressed by
  // some mobile browsers (same fix already applied to RegisterScreen and
  // other forms in this app), which would otherwise leave a failed photo
  // upload completely invisible, and a completed one with no confirmation
  // beyond the thumbnail silently appearing.
  const { errorMessage, successMessage, setErrorMessage, onStart, onSuccess } = useUploadFeedback();
  const styles = useThemedStyles((colors) => ({
    container: { flex: 1, backgroundColor: colors.background },
    content: { paddingTop: 60, paddingBottom: 32 },
    centeredColumn: { width: "100%" as const, maxWidth: MAX_CONTENT_WIDTH, alignSelf: "center" as const, paddingHorizontal: 20 },
    headerRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, marginBottom: 16 },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surface,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    title: { fontSize: 22, fontWeight: "800" as const, color: colors.text },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 16,
      marginBottom: 14,
      shadowColor: "#000",
      shadowOpacity: colors.shadowOpacity,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    twoCol: { flexDirection: "row" as const, gap: 12 },
    twoColItem: { flex: 1 },
    sectionLabel: { fontSize: 14, fontWeight: "700" as const, color: colors.text, marginBottom: 10 },
    sectionLabelSpaced: { marginTop: 16 },
    photosHeaderRow: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      marginBottom: 4,
    },
    photoCount: { fontSize: 13, fontWeight: "700" as const, color: colors.textMuted },
    photoHint: { fontSize: 12, color: colors.textFaint, marginBottom: 10 },
    photoRow: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 10 },
    uploadProgressWrap: { marginTop: 12 },
    thumbnailWrap: { position: "relative" as const },
    thumbnail: { width: 76, height: 76, borderRadius: 10, backgroundColor: colors.placeholderBg },
    removeBadge: {
      position: "absolute" as const,
      top: -6,
      right: -6,
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.danger,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    removeBadgeText: { color: "#fff", fontSize: 14, fontWeight: "700" as const, lineHeight: 16 },
    addPhotoButton: {
      width: 76,
      height: 76,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      borderStyle: "dashed" as const,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      gap: 4,
      padding: 4,
      position: "relative" as const,
      overflow: "hidden" as const,
    },
    addPhotoText: { fontSize: 10, color: colors.textMuted, textAlign: "center" as const, fontWeight: "600" as const },
    disabled: { opacity: 0.5 },
    chipRow: { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 8 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.surfaceAlt },
    chipText: { color: colors.textSecondary, fontWeight: "600" as const },
    chipTextActive: { color: "#fff" },
    reviewNote: { fontSize: 13, color: colors.textMuted, lineHeight: 18, marginBottom: 14 },
    deleteButtonWrap: { marginTop: 12 },
  }));

  useEffect(() => {
    if (productQuery.data) {
      const p = productQuery.data;
      setTitle(p.title);
      setDescription(p.description);
      setPrice(String(p.price));
      setStock(String(p.stock));
      setWeight(p.weight ?? "");
      setBrand(p.brand ?? "");
      setSku(p.sku ?? "");
      setImages(p.images);
      setCategoryId(p.categoryId);
      setStatus(p.status);
    }
  }, [productQuery.data]);

  const handleWebFileSelect = async (file: File) => {
    if (images.length >= MAX_PRODUCT_IMAGES) return;
    onStart();
    setUploadProgress(0);
    setUploading(true);
    try {
      const result = await uploadWebFile(file, "product", setUploadProgress);
      setImages((prev) => [...prev, result.url]);
      onSuccess(result);
    } catch (error) {
      if (!(error instanceof ImagePickerCancelledError)) {
        setErrorMessage(getErrorMessage(error, "Could not upload that photo. Please try again."));
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAddPhoto = async () => {
    if (images.length >= MAX_PRODUCT_IMAGES) return;
    onStart();
    setUploadProgress(0);
    setUploading(true);
    try {
      const result = await pickAndUploadImage("product", setUploadProgress);
      setImages((prev) => [...prev, result.url]);
      onSuccess(result);
    } catch (error) {
      if (!(error instanceof ImagePickerCancelledError)) {
        setErrorMessage(getErrorMessage(error, "Could not upload that photo. Please try again."));
      }
    } finally {
      setUploading(false);
    }
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title,
        description,
        price: Number(price),
        currency: "NGN",
        stock: Number(stock),
        weight: weight.trim() || undefined,
        brand: brand.trim() || undefined,
        sku: sku.trim() || undefined,
        images,
        categoryId: categoryId as string,
        status,
      };
      return productId ? ProductsApi.update(productId, payload) : ProductsApi.create(needsShop && vendorId ? { ...payload, vendorId } : payload);
    },
    onSuccess: (saved) => {
      // Reopening this form must start from what was just saved, never from
      // an older cached copy that would overwrite it on the next save.
      queryClient.setQueryData(["product", saved.id], saved);
      refreshProducts(queryClient);
      navigation.goBack();
    },
    onError: (error: any) => {
      setErrorMessage(getErrorMessage(error, "Could not save product. Please try again."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => ProductsApi.remove(productId as string),
    onSuccess: () => {
      navigation.goBack();
      queryClient.removeQueries({ queryKey: ["product", productId] });
      refreshProducts(queryClient);
    },
    onError: (error: unknown) => {
      setErrorMessage(getErrorMessage(error, "Could not delete product. Please try again."));
    },
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.centeredColumn}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.backButton}>
            <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
          </Pressable>
          <Text style={styles.title}>{productId ? "Edit product" : "New product"}</Text>
        </View>

        {productQuery.data?.approvalStatus === ProductApprovalStatus.REJECTED && (
          <StatusBanner
            type="error"
            message={`Not approved: ${productQuery.data.rejectionReason ?? "see the store admin."}${
              isVendor ? "\nFix it and save to send it for review again." : ""
            }`}
          />
        )}
        {errorMessage && <StatusBanner type="error" message={errorMessage} />}
        {successMessage && <StatusBanner type="success" message={successMessage} />}

        {needsShop && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Shop</Text>
            {vendorsQuery.isError && <Text style={styles.photoHint}>Couldn't load the shops. Go back and try again.</Text>}
            <View style={styles.chipRow}>
              {(vendorsQuery.data ?? []).map((vendor) => (
                <Pressable
                  key={vendor.id}
                  style={[styles.chip, vendorId === vendor.id && { backgroundColor: theme.primaryColor }]}
                  onPress={() => setVendorId(vendor.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: vendorId === vendor.id }}
                  accessibilityLabel={vendor.businessName}
                >
                  <Text style={[styles.chipText, vendorId === vendor.id && styles.chipTextActive]}>
                    {vendor.businessName}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <View style={styles.card}>
          <FormInput label="Title" value={title} onChangeText={setTitle} />
          <FormInput label="Description" value={description} onChangeText={setDescription} multiline />
          <View style={styles.twoCol}>
            <View style={styles.twoColItem}>
              <FormInput label="Price (NGN)" value={price} onChangeText={setPrice} keyboardType="numeric" />
            </View>
            <View style={styles.twoColItem}>
              <FormInput label="Stock" value={stock} onChangeText={setStock} keyboardType="numeric" />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Product details</Text>
          <View style={styles.twoCol}>
            <View style={styles.twoColItem}>
              <FormInput
                label="Weight / size"
                value={weight}
                onChangeText={setWeight}
                placeholder="e.g. 5kg, 1 Litre"
              />
            </View>
            <View style={styles.twoColItem}>
              <FormInput label="Brand" value={brand} onChangeText={setBrand} placeholder="Optional" />
            </View>
          </View>
          <FormInput label="SKU" value={sku} onChangeText={setSku} placeholder="Optional — your own product code" />
        </View>

        <View style={styles.card}>
          <View style={styles.photosHeaderRow}>
            <Text style={styles.sectionLabel}>Photos</Text>
            <Text style={styles.photoCount}>
              {images.length}/{MAX_PRODUCT_IMAGES}
            </Text>
          </View>
          <Text style={styles.photoHint}>
            {MIN_PRODUCT_IMAGES}–{MAX_PRODUCT_IMAGES} photos required — the first one is used as
            the main listing image.
          </Text>
          <View style={styles.photoRow}>
            {images.map((uri) => (
              <View key={uri} style={styles.thumbnailWrap}>
                <Image source={{ uri: optimizedImageUrl(uri, 150) }} style={styles.thumbnail} />
                <Pressable
                  style={styles.removeBadge}
                  onPress={() => setImages((prev) => prev.filter((img) => img !== uri))}
                >
                  <Text style={styles.removeBadgeText}>×</Text>
                </Pressable>
              </View>
            ))}
            {images.length < MAX_PRODUCT_IMAGES && (
              <Pressable
                style={[styles.addPhotoButton, uploading && styles.disabled]}
                onPress={Platform.OS === "web" ? undefined : handleAddPhoto}
                disabled={uploading}
              >
                <Ionicons name="camera" size={20} color={theme.colors.textMuted} />
                <Text style={styles.addPhotoText}>{uploading ? "Uploading…" : "Add photo"}</Text>
                <WebFileInputOverlay disabled={uploading} onChange={handleWebFileSelect} />
              </Pressable>
            )}
          </View>
          {uploading && (
            <View style={styles.uploadProgressWrap}>
              <UploadProgressBar percent={uploadProgress} />
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Category</Text>
          <View style={styles.chipRow}>
            {(categoriesQuery.data ?? []).map((category) => (
              <Pressable
                key={category.id}
                style={[
                  styles.chip,
                  categoryId === category.id && { backgroundColor: theme.primaryColor },
                ]}
                onPress={() => setCategoryId(category.id)}
              >
                <Text style={[styles.chipText, categoryId === category.id && styles.chipTextActive]}>
                  {category.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.sectionLabel, styles.sectionLabelSpaced]}>Status</Text>
          <View style={styles.chipRow}>
            {[ProductStatus.DRAFT, ProductStatus.ACTIVE, ProductStatus.ARCHIVED].map((s) => (
              <Pressable
                key={s}
                style={[styles.chip, status === s && { backgroundColor: theme.primaryColor }]}
                onPress={() => setStatus(s)}
              >
                <Text style={[styles.chipText, status === s && styles.chipTextActive]}>{s}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {isVendor && (
          <Text style={styles.reviewNote}>
            {productQuery.data?.approvalStatus === ProductApprovalStatus.APPROVED
              ? "Changing the title, description, photos, category, size or brand takes this product off the store until an admin approves it again. Price and stock changes go live straight away."
              : "An admin checks every product before it appears in the store. Set the status to ACTIVE to send it for review."}
          </Text>
        )}

        <PrimaryButton
          title="Save product"
          onPress={() => saveMutation.mutate()}
          loading={saveMutation.isPending}
          disabled={
            !title ||
            !description ||
            !price ||
            !stock ||
            !categoryId ||
            (needsShop && !vendorId) ||
            images.length < MIN_PRODUCT_IMAGES
          }
        />

        {productId && (
          <View style={styles.deleteButtonWrap}>
            <PrimaryButton
              title="Delete product"
              variant="danger"
              onPress={() =>
                Alert.alert("Delete product", "This cannot be undone.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate() },
                ])
              }
              loading={deleteMutation.isPending}
            />
          </View>
        )}
      </View>
    </ScrollView>
  );
}

import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { CategoriesApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/errorMessage";
import {
  ImagePickerCancelledError,
  pickAndUploadImage,
  uploadWebFile,
  type UploadResult,
} from "../../api/upload";
import { CategoryArt } from "../../components/CategoryArt";
import { FormInput } from "../../components/FormInput";
import { PrimaryButton } from "../../components/PrimaryButton";
import { StatusBanner } from "../../components/StatusBanner";
import { UploadProgressBar } from "../../components/UploadProgressBar";
import { WebFileInputOverlay } from "../../components/WebFileInputOverlay";
import { useUploadFeedback } from "../../hooks/useUploadFeedback";
import { useTheme } from "../../theme/ThemeContext";
import { useThemedStyles } from "../../theme/useThemedStyles";
import type { AdminStackParamList } from "../../navigation/types";

export function CategoryFormScreen() {
  const route = useRoute<RouteProp<AdminStackParamList, "CategoryForm">>();
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const queryClient = useQueryClient();
  const theme = useTheme();
  const categoryId = route.params?.categoryId;

  const categoriesQuery = useQuery({ queryKey: ["adminCategories"], queryFn: CategoriesApi.listAll });
  const existing = categoriesQuery.data?.find((c) => c.id === categoryId);

  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { errorMessage, successMessage, setErrorMessage, onStart, onSuccess } = useUploadFeedback();
  const styles = useThemedStyles((colors) => ({
    container: { flex: 1, backgroundColor: colors.surface },
    content: {
      width: "100%" as const,
      maxWidth: 640,
      alignSelf: "center" as const,
      padding: 20,
      paddingTop: 60,
      paddingBottom: 40,
    },
    headerRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, marginBottom: 20 },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surfaceAlt,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    title: { fontSize: 24, fontWeight: "800" as const, color: colors.text, flex: 1 },
    sectionLabel: { fontSize: 13, fontWeight: "700" as const, color: colors.textSecondary, marginBottom: 8 },
    logoRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 16, marginBottom: 20 },
    // Light in both themes, like the store's own tiles.
    preview: {
      width: 84,
      height: 78,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: "#F7F4F6",
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    logoActions: { flex: 1, gap: 10, alignItems: "flex-start" as const },
    button: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 8,
      backgroundColor: colors.surfaceAlt,
      position: "relative" as const,
      overflow: "hidden" as const,
    },
    buttonText: { color: colors.text, fontWeight: "600" as const },
    hint: { fontSize: 12, color: colors.textMuted },
    progress: { width: "100%" as const, maxWidth: 200 },
    disabled: { opacity: 0.5 },
    toggleRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, marginBottom: 24 },
    toggleText: { flex: 1, gap: 2 },
    toggleLabel: { fontSize: 15, color: colors.text, fontWeight: "600" as const },
    deleteArea: { marginTop: 28, alignItems: "center" as const, gap: 12 },
    deleteActions: { flexDirection: "row" as const, gap: 12 },
    deleteText: { color: colors.danger, fontWeight: "700" as const },
    confirmText: { color: colors.text, textAlign: "center" as const },
  }));

  // Keyed on the id, not the object: a background refetch must not wipe
  // what the admin has typed.
  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setLogoUrl(existing.logoUrl);
      setIsActive(existing.isActive);
    }
  }, [existing?.id]);

  const upload = async (run: () => Promise<UploadResult>) => {
    onStart();
    setUploadProgress(0);
    setUploading(true);
    try {
      const result = await run();
      setLogoUrl(result.url);
      onSuccess(result, "Logo uploaded");
    } catch (error) {
      if (!(error instanceof ImagePickerCancelledError)) {
        setErrorMessage(getErrorMessage(error, "Could not upload that image. Please try again."));
      }
    } finally {
      setUploading(false);
    }
  };

  const onSaved = () => {
    queryClient.invalidateQueries({ queryKey: ["adminCategories"] });
    queryClient.invalidateQueries({ queryKey: ["categories"] });
    navigation.goBack();
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { name: name.trim(), logoUrl, isActive };
      return categoryId ? CategoriesApi.update(categoryId, payload) : CategoriesApi.create(payload);
    },
    onSuccess: onSaved,
    onError: (error) => setErrorMessage(getErrorMessage(error, "Could not save the category. Please try again.")),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => CategoriesApi.remove(id),
    onSuccess: onSaved,
    onError: (error) => {
      setConfirmingDelete(false);
      setErrorMessage(getErrorMessage(error, "Could not delete the category. Please try again."));
    },
  });

  const loadingExisting = Boolean(categoryId) && !existing;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.text} />
        </Pressable>
        <Text style={styles.title}>{categoryId ? "Edit category" : "New category"}</Text>
      </View>

      {errorMessage && <StatusBanner type="error" message={errorMessage} />}
      {successMessage && <StatusBanner type="success" message={successMessage} />}
      {loadingExisting && categoriesQuery.isError && (
        <StatusBanner type="error" message="Couldn't load this category. Go back and try again." />
      )}

      <FormInput label="Name" value={name} onChangeText={setName} maxLength={60} placeholder="e.g. Frozen Foods" />

      <Text style={styles.sectionLabel}>Logo</Text>
      <View style={styles.logoRow}>
        <View style={styles.preview}>
          <CategoryArt name={name} logoUrl={logoUrl} size={64} />
        </View>
        <View style={styles.logoActions}>
          <Pressable
            style={[styles.button, uploading && styles.disabled]}
            onPress={
              Platform.OS === "web" ? undefined : () => upload(() => pickAndUploadImage("logo", setUploadProgress))
            }
            disabled={uploading}
          >
            <Text style={styles.buttonText}>
              {uploading ? "Uploading…" : logoUrl ? "Replace logo" : "Upload logo"}
            </Text>
            <WebFileInputOverlay
              disabled={uploading}
              onChange={(file) => upload(() => uploadWebFile(file, "logo", setUploadProgress))}
            />
          </Pressable>
          {uploading ? (
            <View style={styles.progress}>
              <UploadProgressBar percent={uploadProgress} />
            </View>
          ) : logoUrl ? (
            <Pressable onPress={() => setLogoUrl(null)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.deleteText}>Remove logo</Text>
            </Pressable>
          ) : (
            <Text style={styles.hint}>Without a logo, the store shows the picture on the left.</Text>
          )}
        </View>
      </View>

      <View style={styles.toggleRow}>
        <View style={styles.toggleText}>
          <Text style={styles.toggleLabel}>Show in the store</Text>
          <Text style={styles.hint}>
            When off, the category is hidden from shoppers and vendors. Its products can still be found by search.
          </Text>
        </View>
        <Switch value={isActive} onValueChange={setIsActive} accessibilityLabel="Show in the store" />
      </View>

      <PrimaryButton
        title="Save category"
        onPress={() => saveMutation.mutate()}
        loading={saveMutation.isPending}
        disabled={!name.trim() || uploading || loadingExisting}
      />

      {/* Confirmed inline: Alert.alert does nothing on the web build. */}
      {existing && (
        <View style={styles.deleteArea}>
          {confirmingDelete ? (
            <>
              <Text style={styles.confirmText}>Delete "{existing.name}"? This cannot be undone.</Text>
              <View style={styles.deleteActions}>
                <Pressable style={styles.button} onPress={() => setConfirmingDelete(false)} accessibilityRole="button">
                  <Text style={styles.buttonText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.button, deleteMutation.isPending && styles.disabled]}
                  disabled={deleteMutation.isPending}
                  onPress={() => deleteMutation.mutate(existing.id)}
                  accessibilityRole="button"
                >
                  <Text style={styles.deleteText}>Yes, delete</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <Pressable onPress={() => setConfirmingDelete(true)} hitSlop={8} accessibilityRole="button">
              <Text style={styles.deleteText}>Delete category</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

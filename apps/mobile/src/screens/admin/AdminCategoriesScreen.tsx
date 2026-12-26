import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import type { AdminCategoryDto } from "@ikaystores/shared";
import { CategoriesApi } from "../../api/endpoints";
import { getErrorMessage } from "../../api/errorMessage";
import { CategoryArt } from "../../components/CategoryArt";
import { PrimaryButton } from "../../components/PrimaryButton";
import { StatusBanner } from "../../components/StatusBanner";
import { useTheme } from "../../theme/ThemeContext";
import { useThemedStyles } from "../../theme/useThemedStyles";
import type { AdminStackParamList } from "../../navigation/types";

export function AdminCategoriesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AdminStackParamList>>();
  const theme = useTheme();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const categoriesQuery = useQuery({ queryKey: ["adminCategories"], queryFn: CategoriesApi.listAll });
  const styles = useThemedStyles((colors, { primaryColor }) => ({
    container: { flex: 1, backgroundColor: colors.background, paddingTop: 60 },
    column: { width: "100%" as const, maxWidth: 800, alignSelf: "center" as const, paddingHorizontal: 16 },
    header: {
      flexDirection: "row" as const,
      justifyContent: "space-between" as const,
      alignItems: "center" as const,
      marginBottom: 6,
    },
    title: { fontSize: 26, fontWeight: "800" as const, color: colors.text },
    hint: { color: colors.textMuted, marginBottom: 16 },
    list: { paddingBottom: 24 },
    message: { textAlign: "center" as const, marginTop: 40, color: colors.textMuted },
    retry: { textAlign: "center" as const, marginTop: 14, fontWeight: "700" as const, color: primaryColor },
    row: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 12,
      marginBottom: 10,
    },
    rowMain: { flex: 1, flexDirection: "row" as const, alignItems: "center" as const, gap: 12 },
    // Light in both themes, like the store's own tiles.
    logo: {
      width: 56,
      height: 56,
      borderRadius: 12,
      backgroundColor: "#F7F4F6",
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    rowBody: { flex: 1 },
    name: { fontSize: 15, fontWeight: "700" as const, color: colors.text },
    meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    move: { padding: 8 },
    disabled: { opacity: 0.25 },
  }));

  const reorderMutation = useMutation({
    mutationFn: (orderedIds: string[]) => CategoriesApi.reorder({ orderedIds }),
    onSuccess: (data) => {
      setErrorMessage(null);
      queryClient.setQueryData(["adminCategories"], data);
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, "Could not change the order. Please try again.")),
  });

  const categories = categoriesQuery.data ?? [];

  const move = (index: number, direction: -1 | 1) => {
    const ids = categories.map((c) => c.id);
    [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
    reorderMutation.mutate(ids);
  };

  const renderMove = (item: AdminCategoryDto, index: number, direction: -1 | 1) => {
    const atEnd = direction === -1 ? index === 0 : index === categories.length - 1;
    const disabled = atEnd || reorderMutation.isPending;
    return (
      <Pressable
        style={[styles.move, disabled && styles.disabled]}
        disabled={disabled}
        onPress={() => move(index, direction)}
        accessibilityRole="button"
        accessibilityLabel={`Move ${item.name} ${direction === -1 ? "up" : "down"}`}
      >
        <Ionicons name={direction === -1 ? "arrow-up" : "arrow-down"} size={20} color={theme.colors.text} />
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.column}>
        <View style={styles.header}>
          <Text style={styles.title}>Categories</Text>
          <PrimaryButton title="+ New" onPress={() => navigation.navigate("CategoryForm", undefined)} />
        </View>
        <Text style={styles.hint}>Shown in this order in the store. Tap one to edit it.</Text>
        {errorMessage && <StatusBanner type="error" message={errorMessage} />}
      </View>

      {categoriesQuery.isLoading ? (
        <ActivityIndicator color={theme.primaryColor} />
      ) : categoriesQuery.isError ? (
        <>
          <Text style={styles.message}>Couldn't load categories.</Text>
          <Pressable onPress={() => categoriesQuery.refetch()} hitSlop={10} accessibilityRole="button">
            <Text style={styles.retry}>Try Again</Text>
          </Pressable>
        </>
      ) : (
        <FlatList
          data={categories}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.message}>No categories yet.</Text>}
          renderItem={({ item, index }) => (
            <View style={styles.column}>
              <View style={styles.row}>
                <Pressable
                  style={styles.rowMain}
                  onPress={() => navigation.navigate("CategoryForm", { categoryId: item.id })}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${item.name}`}
                >
                  <View style={styles.logo}>
                    <CategoryArt name={item.name} logoUrl={item.logoUrl} size={44} />
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text style={styles.meta}>
                      {item.productCount} {item.productCount === 1 ? "product" : "products"}
                      {item.isActive ? "" : " · Hidden"}
                    </Text>
                  </View>
                </Pressable>
                {renderMove(item, index, -1)}
                {renderMove(item, index, 1)}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

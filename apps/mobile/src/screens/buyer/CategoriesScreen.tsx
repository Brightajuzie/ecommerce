import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useQuery } from "@tanstack/react-query";
import { CategoriesApi } from "../../api/endpoints";
import { CategoryTile } from "../../components/CategoryTile";
import { useTheme } from "../../theme/ThemeContext";
import { useThemedStyles } from "../../theme/useThemedStyles";
import type { BuyerTabParamList } from "../../navigation/types";

/** Every category at a glance; picking one opens it in Home's product grid. */
export function CategoriesScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<BuyerTabParamList>>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const categoriesQuery = useQuery({ queryKey: ["categories"], queryFn: CategoriesApi.list });
  const styles = useThemedStyles((colors, { primaryColor }) => ({
    container: { flex: 1, backgroundColor: colors.background },
    content: { width: "100%" as const, maxWidth: 900, alignSelf: "center" as const, padding: 16 },
    title: { fontSize: 26, fontWeight: "800" as const, color: colors.text, marginBottom: 20 },
    grid: { flexDirection: "row" as const, flexWrap: "wrap" as const, rowGap: 24 },
    cell: { width: "33.33%" as const, maxWidth: 150, alignItems: "center" as const },
    message: { color: colors.textMuted, textAlign: "center" as const, marginTop: 40 },
    retry: { marginTop: 14, alignSelf: "center" as const, fontWeight: "700" as const, color: primaryColor },
  }));

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}>
      <Text style={styles.title}>Categories</Text>
      {categoriesQuery.isLoading ? (
        <ActivityIndicator color={theme.primaryColor} />
      ) : categoriesQuery.isError ? (
        <>
          <Text style={styles.message}>Couldn't load categories. Check your connection and try again.</Text>
          <Pressable onPress={() => categoriesQuery.refetch()} hitSlop={10} accessibilityRole="button">
            <Text style={styles.retry}>Try Again</Text>
          </Pressable>
        </>
      ) : (
        <View style={styles.grid}>
          {categoriesQuery.data?.map((category, i) => (
            <View key={category.id} style={styles.cell}>
              <CategoryTile
                category={category}
                index={i}
                onPress={() => navigation.navigate("Home", { categoryId: category.id })}
              />
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

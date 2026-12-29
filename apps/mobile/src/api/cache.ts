import type { QueryClient } from "@tanstack/react-query";

// Every cached list or count that a change to one kind of record affects, in
// one place, so each screen that changes it refreshes all the others too.
const invalidate = (queryClient: QueryClient, keys: string[]) => {
  for (const key of keys) queryClient.invalidateQueries({ queryKey: [key] });
};

export const refreshProducts = (queryClient: QueryClient) =>
  invalidate(queryClient, [
    "products",
    "product",
    "myProducts",
    "adminProducts",
    "adminPendingProducts",
    "adminDashboardProducts",
    "adminCategories", // shows a product count per category
  ]);

export const refreshVendors = (queryClient: QueryClient) => {
  invalidate(queryClient, ["allVendors", "vendors", "adminUsers", "adminDashboardUsers"]);
  // Deleting a vendor deletes their products as well.
  refreshProducts(queryClient);
};

export const refreshUsers = (queryClient: QueryClient) =>
  invalidate(queryClient, ["adminUsers", "adminUser", "adminDashboardUsers", "allVendors"]);

export const refreshSlides = (queryClient: QueryClient) => invalidate(queryClient, ["adminSlides", "slides"]);

// Placing an order empties the cart and takes stock off the products.
export const refreshAfterCheckout = (queryClient: QueryClient) =>
  invalidate(queryClient, ["cart", "orders", "products", "product"]);

// The same for every visitor, so safe to keep when the signed-in user changes.
const PUBLIC_KEYS = new Set(["categories", "products", "slides", "settings", "vendors", "banks"]);

export const clearPrivateData = (queryClient: QueryClient) =>
  queryClient.resetQueries({ predicate: (query) => !PUBLIC_KEYS.has(String(query.queryKey[0])) });

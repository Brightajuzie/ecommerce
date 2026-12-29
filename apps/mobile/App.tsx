import { useEffect, useRef } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { clearPrivateData } from "./src/api/cache";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { useAuthStore } from "./src/store/authStore";
import { useGuestCartStore } from "./src/store/guestCartStore";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

function AppContent() {
  const theme = useTheme();
  const userId = useAuthStore((s) => s.user?.id);
  const previousUserId = useRef(userId);

  // Signing out or switching account must not leave the last person's orders,
  // wallet or products on screen for the next one. Runs after the old screens
  // are gone, so nothing refetches for them.
  useEffect(() => {
    if (previousUserId.current && previousUserId.current !== userId) {
      clearPrivateData(queryClient);
    }
    previousUserId.current = userId;
  }, [userId]);

  return (
    <>
      <RootNavigator />
      {/* Content is light-on-dark or dark-on-light depending on our own
          resolved scheme, not "auto" — the user can force dark/light
          independent of the device's own appearance setting. */}
      <StatusBar style={theme.scheme === "dark" ? "light" : "dark"} />
    </>
  );
}

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrateGuestCart = useGuestCartStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
    hydrateGuestCart();
  }, [hydrate, hydrateGuestCart]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

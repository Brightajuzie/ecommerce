import { useEffect, useState } from "react";
import { Linking, Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { secureStorage } from "../store/secureStorage";
import { LiveIcon } from "./LiveIcon";
import { useTheme } from "../theme/ThemeContext";
import { useThemedStyles } from "../theme/useThemedStyles";

// EAS free-tier "preview" build artifacts expire 14 days after the build
// (this one was built 2026-08-22, expires 2026-09-05) — replace with a
// permanent host (own storage, Play Store listing) before that, or re-build
// and swap this URL. Package reverted to com.ikaystores.app (matching the
// Play Store listing), and — critically — this is the first build with
// EXPO_PUBLIC_API_URL correctly pinned to the deployed Render API via
// eas.json instead of the local-dev .env's localhost value; verified by
// extracting the compiled bundle and confirming it contains the Render URL
// and zero occurrences of "localhost".
const ANDROID_APK_URL =
  "https://expo.dev/artifacts/eas/Q4Eb5-yEtmpdPU5xoP315OKOlsuAiGSEb2QkvZ4U0DU.apk";

// No iOS build exists yet — real-device installs need an Apple Developer
// Program membership for ad-hoc/TestFlight distribution, which this project
// doesn't have configured. Flip this once an IPA/TestFlight link exists.
const IOS_APP_URL: string | null = null;

const DISMISSED_KEY = "ikaystores.appBannerDismissed";

export function AppDownloadBanner() {
  const theme = useTheme();
  // Shown inline because Alert.alert is a no-op on web, the only platform
  // this banner renders on.
  const [notice, setNotice] = useState<string | null>(null);
  // "Get app" reveals the Android/iOS buttons.
  const [showStores, setShowStores] = useState(false);
  // Starts hidden until storage says otherwise, so it never flashes up for
  // someone who already closed it.
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    secureStorage
      .getItem(DISMISSED_KEY)
      .then((stored) => setDismissed(stored === "1"))
      .catch(() => setDismissed(false));
  }, []);

  const styles = useThemedStyles((colors, { accentColor, primaryColor }) => ({
    wrapper: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 15,
      marginHorizontal: 15,
      marginTop: 24,
    },
    headerRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 11 },
    iconTile: {
      width: 42,
      height: 42,
      borderRadius: 10,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      backgroundColor: accentColor ?? colors.successSubtle,
    },
    textBlock: { flex: 1 },
    title: { fontSize: 14.5, lineHeight: 19, fontWeight: "700" as const, color: colors.text },
    subtitle: { fontSize: 12.5, lineHeight: 17, color: colors.textMuted },
    getApp: { fontSize: 14, fontWeight: "700" as const, color: primaryColor },
    buttonRow: { flexDirection: "row" as const, gap: 10, marginTop: 12 },
    button: {
      width: 114,
      height: 46,
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 7,
      paddingLeft: 13,
      borderRadius: 8,
    },
    buttonIos: { backgroundColor: "#000", borderWidth: 1, borderColor: colors.border },
    buttonCaption: { fontSize: 9, lineHeight: 12, color: "rgba(255,255,255,0.8)", fontWeight: "600" as const },
    buttonLabel: { fontSize: 13.5, lineHeight: 16, color: "#fff", fontWeight: "700" as const },
  }));

  if (Platform.OS !== "web" || dismissed) {
    return null;
  }

  const openLink = (url: string) => {
    Linking.openURL(url).catch(() => setNotice("Could not open the link. Please try again in a moment."));
  };

  const handleIosPress = () => {
    if (IOS_APP_URL) {
      openLink(IOS_APP_URL);
    } else {
      setNotice("The iOS app is coming soon. You can keep shopping right here in your browser.");
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <View style={styles.iconTile}>
          <LiveIcon motion="ring" every={3500}>
            <Ionicons name="phone-portrait-outline" size={22} color={theme.primaryColor} />
          </LiveIcon>
        </View>
        <View style={styles.textBlock}>
          <Text style={styles.title}>Get the Ikay app</Text>
          <Text style={styles.subtitle}>
            {notice ?? "Faster checkout and live order tracking"}
          </Text>
        </View>
        <Pressable
          onPress={() => setShowStores((open) => !open)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityState={{ expanded: showStores }}
        >
          <Text style={styles.getApp}>Get app</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setDismissed(true);
            secureStorage.setItem(DISMISSED_KEY, "1").catch(() => {});
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Dismiss app banner"
        >
          <Ionicons name="close" size={20} color={theme.colors.textMuted} />
        </Pressable>
      </View>
      {showStores && (
        <View style={styles.buttonRow}>
          <Pressable
            style={[styles.button, { backgroundColor: theme.primaryColor }]}
            onPress={() => openLink(ANDROID_APK_URL)}
            accessibilityRole="button"
            accessibilityLabel="Download for Android"
          >
            <Ionicons name="logo-android" size={20} color="#fff" />
            <View>
              <Text style={styles.buttonCaption}>Download for</Text>
              <Text style={styles.buttonLabel}>Android</Text>
            </View>
          </Pressable>
          <Pressable
            style={[styles.button, styles.buttonIos]}
            onPress={handleIosPress}
            accessibilityRole="button"
            accessibilityLabel="Download for iOS"
          >
            <Ionicons name="logo-apple" size={20} color="#fff" />
            <View>
              <Text style={styles.buttonCaption}>Download for</Text>
              <Text style={styles.buttonLabel}>iOS</Text>
            </View>
          </Pressable>
        </View>
      )}
    </View>
  );
}

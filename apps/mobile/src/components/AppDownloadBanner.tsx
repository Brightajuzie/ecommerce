import { useState } from "react";
import { Image, Linking, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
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
  "https://expo.dev/artifacts/eas/6w6DWccmSAwURThEJCUZZgdK4QGfMZ5LMI-n99MZlK0.apk";

// No iOS build exists yet — real-device installs need an Apple Developer
// Program membership for ad-hoc/TestFlight distribution, which this project
// doesn't have configured. Flip this once an IPA/TestFlight link exists.
const IOS_APP_URL: string | null = null;

export function AppDownloadBanner() {
  const theme = useTheme();
  // Shown inline because Alert.alert is a no-op on web, the only platform
  // this banner renders on.
  const [notice, setNotice] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const bleeds = width < 768;

  const styles = useThemedStyles((colors) => ({
    wrapper: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 14,
      paddingHorizontal: 16,
      paddingVertical: 15,
      marginHorizontal: 15,
      marginTop: 10,
      marginBottom: 16,
      shadowColor: "#000",
      shadowOpacity: 0.08,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
    },
    // On phones the card runs off the right edge of the screen.
    wrapperBleed: { marginRight: 0, borderTopRightRadius: 0, borderBottomRightRadius: 0 },
    headerRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 11 },
    logoTile: {
      width: 38,
      height: 38,
      borderRadius: 6,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    },
    logo: { width: 30, height: 23 },
    textBlock: { flex: 1 },
    title: { fontSize: 15.5, lineHeight: 20, fontWeight: "700" as const, letterSpacing: -0.2, color: colors.text },
    subtitle: { fontSize: 11, lineHeight: 15, color: colors.textSecondary },
    buttonRow: { flexDirection: "row" as const, gap: 10, marginTop: 9 },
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

  if (Platform.OS !== "web") {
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
    <View style={[styles.wrapper, bleeds && styles.wrapperBleed]}>
      <View style={styles.headerRow}>
        <View style={[styles.logoTile, { backgroundColor: theme.primaryColor }]}>
          <Image source={require("../../assets/logo-white.png")} style={styles.logo} resizeMode="contain" />
        </View>
        <View style={styles.textBlock}>
          <Text style={styles.title}>Shop faster on the ikaystores App</Text>
          <Text style={styles.subtitle}>
            {notice ?? "Faster browsing, biometric login, and order tracking."}
          </Text>
        </View>
      </View>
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
    </View>
  );
}

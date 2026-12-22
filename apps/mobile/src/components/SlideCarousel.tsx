import { useEffect, useRef, useState } from "react";
import {
  Image,
  Linking,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { SlideDto } from "@ikaystores/shared";
import { SlidesApi } from "../api/endpoints";
import { optimizedImageUrl } from "../utils/image";
import { useTheme } from "../theme/ThemeContext";
import { ChristmasSlide, isChristmasSeason } from "./ChristmasSlide";

const AUTOPLAY_INTERVAL_MS = 5000;
const SETTLE_MS = 140;
const GAP = 8;
const MAX_SLIDE_WIDTH = 640;
const SLIDE_ASPECT = 545 / 261;

// react-native-web passes these through to CSS; native snaps via snapToOffsets.
const webSnapContainer = (Platform.OS === "web" ? { scrollSnapType: "x mandatory" } : null) as ViewStyle | null;
const webSnapItem = (Platform.OS === "web" ? { scrollSnapAlign: "center" } : null) as ViewStyle | null;

/** Built-in brand slide, first outside December; admin-managed slides follow it. */
function BrandSlide({ width }: { width: number }) {
  const theme = useTheme();
  // Everything scales off the 363pt-wide phone design.
  const s = width / 363;
  const line = { fontSize: 25.5 * s, lineHeight: 27.5 * s, fontWeight: "800" as const, letterSpacing: -0.6 * s };
  return (
    <View style={styles.fill}>
      <Image source={require("../../assets/home/hero-basket.jpg")} style={styles.fill} resizeMode="cover" />
      <View style={[styles.brandText, { left: 205 * s, top: 34 * s }]}>
        <Text style={[line, { color: theme.primaryColor }]}>FRESH.</Text>
        <Text style={[line, { color: "#383D42" }]}>EVERYDAY.</Text>
        <Text style={[line, { color: theme.primaryColor }]}>$ave BIG.</Text>
        <Text style={{ fontSize: 12 * s, lineHeight: 16 * s, marginTop: 11 * s, color: "#33373B" }}>
          Same-Day Delivery.
        </Text>
      </View>
    </View>
  );
}

export function SlideCarousel({ onShopPress }: { onShopPress: () => void }) {
  const theme = useTheme();
  const christmas = isChristmasSeason();
  const slidesQuery = useQuery({ queryKey: ["slides"], queryFn: SlidesApi.listActive });
  // A slide whose picture won't load would be a blank panel, so it's dropped.
  const [brokenIds, setBrokenIds] = useState<string[]>([]);
  // null is the built-in slide.
  const slides: (SlideDto | null)[] = [
    null,
    ...(slidesQuery.data ?? []).filter((slide) => !brokenIds.includes(slide.id)),
  ];
  const count = slides.length;
  const loops = count > 1;
  // A copy of the last/first slide on either end keeps both neighbours
  // peeking in and lets autoplay wrap without rewinding.
  const items = loops ? [slides[count - 1], ...slides, slides[0]] : slides;

  const [width, setWidth] = useState(0);
  const slideWidth = Math.min(width, MAX_SLIDE_WIDTH);
  const offsetFor = (i: number) => i * (slideWidth + GAP) - (width - slideWidth) / 2;

  const scrollRef = useRef<ScrollView>(null);
  const indexRef = useRef(1);
  const [activeDot, setActiveDot] = useState(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInteraction = useRef(0);

  useEffect(() => {
    if (!loops || width === 0) return;
    indexRef.current = 1;
    setActiveDot(0);
    const frame = requestAnimationFrame(() =>
      scrollRef.current?.scrollTo({ x: offsetFor(1), animated: false }),
    );
    const timer = setInterval(() => {
      if (Date.now() - lastInteraction.current < AUTOPLAY_INTERVAL_MS) return;
      scrollRef.current?.scrollTo({ x: offsetFor(indexRef.current + 1), animated: true });
    }, AUTOPLAY_INTERVAL_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
      if (settleTimer.current) clearTimeout(settleTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loops, count, width]);

  // Debounced rather than onMomentumScrollEnd, which never fires on web.
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!loops) return;
    const x = event.nativeEvent.contentOffset.x;
    const nearest = Math.round((x + (width - slideWidth) / 2) / (slideWidth + GAP));
    setActiveDot((nearest - 1 + count) % count);
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      let index = nearest;
      if (index <= 0) index = count;
      else if (index > count) index = 1;
      else {
        indexRef.current = index;
        return;
      }
      indexRef.current = index;
      scrollRef.current?.scrollTo({ x: offsetFor(index), animated: false });
    }, SETTLE_MS);
  };

  const markInteraction = () => {
    lastInteraction.current = Date.now();
  };

  return (
    <View style={styles.wrapper} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToOffsets={loops ? items.map((_, i) => Math.max(0, offsetFor(i))) : undefined}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          onTouchStart={markInteraction}
          onScrollBeginDrag={markInteraction}
          style={webSnapContainer}
          contentContainerStyle={[styles.content, !loops && styles.single]}
        >
          {items.map((slide, i) => (
            <Pressable
              key={i}
              style={[styles.slide, webSnapItem, { width: slideWidth, height: slideWidth / SLIDE_ASPECT }]}
              disabled={slide ? !slide.linkUrl : !christmas}
              onPress={() => {
                if (!slide) onShopPress();
                else if (slide.linkUrl) Linking.openURL(slide.linkUrl).catch(() => {});
              }}
              accessibilityLabel={
                slide
                  ? slide.title || "Promotional banner"
                  : christmas
                    ? "Merry Christmas! Fill your festive basket. Shop now"
                    : "Fresh. Everyday. Save big."
              }
            >
              {slide ? (
                <>
                  <Image
                    source={{ uri: optimizedImageUrl(slide.imageUrl, slideWidth * 2) }}
                    style={styles.fill}
                    resizeMode="cover"
                    onError={() => setBrokenIds((ids) => (ids.includes(slide.id) ? ids : [...ids, slide.id]))}
                  />
                  {slide.title ? (
                    <View style={styles.caption}>
                      <Text style={styles.captionText} numberOfLines={2}>
                        {slide.title}
                      </Text>
                    </View>
                  ) : null}
                </>
              ) : christmas ? (
                <ChristmasSlide width={slideWidth} />
              ) : (
                <BrandSlide width={slideWidth} />
              )}
            </Pressable>
          ))}
        </ScrollView>
      )}
      {loops && (
        <View style={styles.dots}>
          {slides.map((slide, i) => (
            <View
              key={slide?.id ?? "built-in"}
              style={[styles.dot, { backgroundColor: i === activeDot ? theme.primaryColor : theme.colors.borderStrong }]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginTop: 14, width: "100%" },
  content: { gap: GAP },
  single: { flexGrow: 1, justifyContent: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 10 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  slide: { borderRadius: 20, overflow: "hidden", backgroundColor: "#fff" },
  fill: { width: "100%", height: "100%" },
  brandText: { position: "absolute" },
  caption: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  captionText: { color: "#fff", fontWeight: "700", fontSize: 14 },
});

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform } from "react-native";

export type LiveMotion = "drive" | "ring" | "sway" | "bob" | "pop";

// Each motion starts and ends at rest, so repeats never jump.
const STOPS = [0, 0.2, 0.4, 0.6, 0.8, 1];
const ROTATIONS = {
  ring: ["0deg", "14deg", "-12deg", "8deg", "-4deg", "0deg"],
  sway: ["0deg", "7deg", "9deg", "-7deg", "-4deg", "0deg"],
};
const DURATION_MS: Record<LiveMotion, number> = { drive: 1100, ring: 900, sway: 1600, bob: 1400, pop: 350 };

function transformFor(motion: LiveMotion, progress: Animated.Value) {
  const to = (outputRange: number[]) => progress.interpolate({ inputRange: STOPS, outputRange });
  switch (motion) {
    case "drive":
      return [{ translateX: to([0, -3, 5, 7, 3, 0]) }];
    case "bob":
      return [{ translateY: to([0, -3, -5, -4, -2, 0]) }];
    case "pop":
      return [{ scale: to([1, 1.14, 1.22, 1.12, 0.97, 1]) }];
    default:
      return [{ rotate: progress.interpolate({ inputRange: STOPS, outputRange: ROTATIONS[motion] }) }];
  }
}

function useReduceMotion(): boolean {
  // Still until the device says motion is fine.
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => mounted && setReduce(enabled))
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduce;
}

/**
 * Gives an icon a small, brief movement: every `every` ms, and/or whenever
 * `playOn` changes to a truthy value. Stays still for anyone who has turned
 * on "reduce motion".
 */
export function LiveIcon({
  motion,
  every,
  playOn,
  children,
}: {
  motion: LiveMotion;
  every?: number;
  playOn?: boolean | number;
  children: ReactNode;
}) {
  const progress = useRef(new Animated.Value(0)).current;
  const previousPlayOn = useRef(playOn);
  const reduceMotion = useReduceMotion();

  const play = () =>
    Animated.timing(progress, {
      toValue: 1,
      duration: DURATION_MS[motion],
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });

  useEffect(() => {
    if (reduceMotion || !every) return;
    const loop = Animated.loop(Animated.sequence([Animated.delay(every), play()]));
    loop.start();
    return () => {
      loop.stop();
      progress.setValue(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion, every, motion]);

  useEffect(() => {
    const changed = previousPlayOn.current !== playOn;
    previousPlayOn.current = playOn;
    if (!changed || !playOn || reduceMotion) return;
    progress.setValue(0);
    const animation = play();
    animation.start();
    return () => {
      animation.stop();
      progress.setValue(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playOn, reduceMotion]);

  return <Animated.View style={{ transform: transformFor(motion, progress) }}>{children}</Animated.View>;
}

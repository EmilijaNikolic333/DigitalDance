import Ionicons from "@expo/vector-icons/Ionicons";
import { useIsFocused } from "expo-router";
import { type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/contexts/theme-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { type TourId, useTours } from "@/hooks/use-tours";
import type { Palette } from "@/lib/theme";
import { navigationTarget } from "@/lib/tour-navigation";

export interface TourStep {
  /** What the arrow points at. A step whose target isn't on the page is left out; without one the tip is in the middle. */
  target?: RefObject<ViewInstance | null>;
  title: string;
  text: string;
}

interface PageTourProps {
  id: TourId;
  steps: TourStep[];
  /** False while the page is still loading, so the tips wait for what they point at. */
  ready: boolean;
  /** For pages that scroll: the ScrollView, and an empty view at the very top of its content. */
  scroll?: { view: RefObject<ScrollViewInstance | null>; top: RefObject<ViewInstance | null> };
  /** False where the app's tab bar isn't visible; the general "how to get around" tip is left for another page. */
  hasNavigation?: boolean;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Area {
  width: number;
  height: number;
  /** Space at the top and bottom that is covered (notch, home indicator) and can't hold a tip. */
  top: number;
  bottom: number;
}

/** Lets the page settle (opening animation, pictures) before the first tip. */
const START_DELAY_MS = 800;
const SCROLL_DELAY_MS = 450;
/** Space around the highlighted part. */
const PADDING = 6;
const ARROW = 34;
const MARGIN = 16;

/**
 * Website: the tips cover the whole window, the navigation bar included, and parts are found by
 * their place in the window. Phone app: the tips cover the page they are put in (the tab bar
 * stays visible below), and parts are found by their place in that page. Pages opened as a
 * separate sheet sit lower than the window's top, so window positions would be off there.
 */
const IN_PAGE = Platform.OS !== "web";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function measure(ref: RefObject<ViewInstance | null>, page: ViewInstance | null): Promise<Rect | null> {
  return new Promise((resolve) => {
    const element = ref.current;
    if (!element) return resolve(null);
    const done = (x: number, y: number, width: number, height: number) =>
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null);
    if (!IN_PAGE) return element.measureInWindow(done);
    if (!page) return resolve(null);
    // measureLayout only works when the page view is an ancestor of the part, which the tips view
    // (a sibling laid over the page) often isn't. Then both window positions are compared instead.
    const fromWindow = () =>
      page.measureInWindow((pageX, pageY) =>
        element.measureInWindow((x, y, width, height) => done(x - pageX, y - pageY, width, height)),
      );
    element.measureLayout(
      page,
      (x, y, width, height) => (width > 0 && height > 0 ? done(x, y, width, height) : fromWindow()),
      fromWindow,
    );
  });
}

/**
 * Tips for someone's first visit to a page: the page is darkened except for one part at a time,
 * with an arrow and a short explanation. Every page has its own tips; the very first one also
 * explains how to get around the app. Put it as the last child of the page's outermost view.
 */
export function PageTour({ id, steps, ready, scroll, hasNavigation = true }: PageTourProps) {
  const { isPending, markSeen, skipAll } = useTours();
  const isFocused = useIsFocused();
  const desktop = useIsDesktop();
  const insets = useSafeAreaInsets();
  const windowSize = useWindowDimensions();

  // Phone app: an empty view over the whole page; positions and the size are taken from it.
  const pageRef = useRef<ViewInstance>(null);
  const [pageSize, setPageSize] = useState<{ width: number; height: number } | null>(null);

  const area: Area = IN_PAGE
    ? {
        width: pageSize?.width ?? windowSize.width,
        height: pageSize?.height ?? windowSize.height,
        // Tab pages start at the top of the screen and end above the tab bar; the others
        // (opened over them) start below the status bar and reach the bottom of the screen.
        top: hasNavigation ? insets.top : 0,
        bottom: hasNavigation ? 0 : insets.bottom,
      }
    : { width: windowSize.width, height: windowSize.height, top: 0, bottom: 0 };

  const pending = isPending(id) && ready && isFocused && (!IN_PAGE || !!pageSize);
  const welcome = hasNavigation && isPending("welcome");

  const [current, setCurrent] = useState<{ steps: TourStep[]; index: number; rect: Rect | null } | null>(null);
  const scrolledRef = useRef(false);
  const runRef = useRef(0);

  const welcomeStep: TourStep = {
    target: navigationTarget,
    title: "Welcome to DigitalDance!",
    text:
      Platform.OS !== "web"
        ? "Use the bar at the bottom to switch between Spotlight, Events, Search, Inbox and your Profile."
        : desktop
          ? "Switch between Spotlight, Events, Search, Inbox and your Profile up here."
          : "Open this menu to get to Spotlight, Events, Search, Inbox and your Profile.",
  };

  const scrollTo = (y: number) => scroll?.view.current?.scrollTo({ y, animated: true });

  /** Finds the step's target, scrolling to it if needed. Undefined: can't be shown. */
  const locate = async (step: TourStep): Promise<Rect | null | undefined> => {
    if (!step.target) return null;
    if (step.target === navigationTarget && IN_PAGE) {
      // The tab bar is right below the page: the arrow points at the page's bottom edge.
      return { x: 0, y: area.height, width: area.width, height: 0 };
    }

    const page = pageRef.current;
    const fits = (r: Rect) =>
      r.y >= area.top && r.y + Math.min(r.height, area.height / 2) <= area.height - area.bottom;

    let rect = await measure(step.target, page);
    if (rect && !fits(rect) && scroll) {
      const top = await measure(scroll.top, page);
      if (!top) return undefined;
      scrolledRef.current = true;
      scrollTo(Math.max(0, rect.y - top.y - area.height * 0.2));
      await wait(SCROLL_DELAY_MS);
      rect = await measure(step.target, page);
    }
    return rect && fits(rect) ? rect : undefined;
  };

  const close = () => {
    runRef.current++;
    setCurrent(null);
    if (scrolledRef.current) scrollTo(0);
    scrolledRef.current = false;
  };

  /** Shows the first step from `index` on that can be shown; past the last one the tour is over. */
  const show = async (list: TourStep[], index: number) => {
    const run = ++runRef.current;
    for (let i = index; i < list.length; i++) {
      const rect = await locate(list[i]);
      if (run !== runRef.current) return;
      if (rect !== undefined) {
        setCurrent({ steps: list, index: i, rect });
        return;
      }
    }
    close();
    markSeen(list[0]?.target === navigationTarget ? ["welcome", id] : [id]);
  };

  const start = () => {
    const present = steps.filter((step) => !step.target || step.target.current);
    show(welcome ? [welcomeStep, ...present] : present, 0);
  };
  const relocate = () => {
    if (current) show(current.steps, current.index);
  };

  // The latest versions, so that the effects below only run when a tour should start or move.
  const latest = useRef({ start, close, relocate });
  useEffect(() => {
    latest.current = { start, close, relocate };
  });

  useEffect(() => {
    if (!pending) return;
    const timeout = setTimeout(() => latest.current.start(), START_DELAY_MS);
    return () => {
      clearTimeout(timeout);
      // Left the page in the middle of the tips: they start over next time.
      latest.current.close();
    };
  }, [pending]);

  // The window was resized or the phone turned: find the target again.
  useEffect(() => {
    latest.current.relocate();
  }, [area.width, area.height]);

  const onNext = useCallback(() => {
    if (current) show(current.steps, current.index + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  const overlay = current ? (
    <TourOverlay
      area={area}
      step={current.steps[current.index]}
      rect={current.rect}
      position={current.index + 1}
      total={current.steps.length}
      onNext={onNext}
      onSkip={() => {
        close();
        skipAll();
      }}
    />
  ) : null;

  if (!IN_PAGE) {
    return overlay ? (
      <Modal visible transparent animationType="fade" onRequestClose={onNext}>
        {overlay}
      </Modal>
    ) : null;
  }

  // Only pages whose tips haven't been seen yet need the view to measure against.
  if (!isPending(id) && !current) return null;
  return (
    <View
      ref={pageRef}
      style={current ? styles.page : styles.pageIdle}
      pointerEvents={current ? "auto" : "none"}
      collapsable={false}
      onLayout={(e) => setPageSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000, elevation: 1000 },
  pageIdle: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
});

interface TourOverlayProps {
  area: Area;
  step: TourStep;
  rect: Rect | null;
  position: number;
  total: number;
  onNext: () => void;
  onSkip: () => void;
}

function TourOverlay({ area, step, rect, position, total, onNext, onSkip }: TourOverlayProps) {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [bubbleHeight, setBubbleHeight] = useState(170);
  const { width, height } = area;

  const bubbleWidth = Math.min(340, width - 2 * MARGIN);
  const last = position === total;
  // A part with no height is an edge (the tab bar below the page): no frame around it.
  const edge = rect?.height === 0;
  const padding = edge ? 0 : PADDING;

  // The highlighted part, kept inside the area.
  const hole = rect
    ? {
        left: Math.max(0, rect.x - padding),
        top: Math.min(height, Math.max(0, rect.y - padding)),
        right: Math.min(width, rect.x + rect.width + padding),
        bottom: Math.min(height, rect.y + rect.height + padding),
      }
    : null;

  let bubbleTop = (height - bubbleHeight) / 2;
  let bubbleLeft = (width - bubbleWidth) / 2;
  let arrow: { left: number; top: number; icon: "arrow-up" | "arrow-down" | "arrow-forward" } | null = null;

  if (hole) {
    const center = (hole.left + hole.right) / 2;
    const needed = bubbleHeight + ARROW + MARGIN;
    const arrowLeft = Math.min(Math.max(center - ARROW / 2, MARGIN / 2), width - ARROW - MARGIN / 2);
    bubbleLeft = Math.min(Math.max(center - bubbleWidth / 2, MARGIN), width - bubbleWidth - MARGIN);

    if (height - area.bottom - hole.bottom >= needed) {
      bubbleTop = hole.bottom + ARROW;
      arrow = { left: arrowLeft, top: hole.bottom, icon: "arrow-up" };
    } else if (hole.top - area.top >= needed) {
      bubbleTop = hole.top - ARROW - bubbleHeight;
      arrow = { left: arrowLeft, top: hole.top - ARROW, icon: "arrow-down" };
    } else if (hole.left >= bubbleWidth + ARROW + MARGIN) {
      // A tall part at the right edge, like the buttons on a video.
      const middle = (hole.top + hole.bottom) / 2;
      bubbleLeft = hole.left - ARROW - bubbleWidth;
      bubbleTop = Math.min(
        Math.max(middle - bubbleHeight / 2, area.top + MARGIN),
        height - area.bottom - bubbleHeight - MARGIN
      );
      arrow = { left: hole.left - ARROW, top: middle - ARROW / 2, icon: "arrow-forward" };
    } else {
      // No room around it: over the bottom of the highlighted part.
      bubbleTop = height - area.bottom - bubbleHeight - MARGIN;
    }
  }

  let dims: ReactNode;
  if (hole) {
    dims = (
      <>
        <View style={[styles.dim, { left: 0, right: 0, top: 0, height: hole.top }]} />
        <View style={[styles.dim, { left: 0, right: 0, top: hole.bottom, bottom: 0 }]} />
        <View style={[styles.dim, { left: 0, width: hole.left, top: hole.top, height: hole.bottom - hole.top }]} />
        <View style={[styles.dim, { left: hole.right, right: 0, top: hole.top, height: hole.bottom - hole.top }]} />
        {edge ? null : (
          <View
            style={[
              styles.ring,
              { left: hole.left, top: hole.top, width: hole.right - hole.left, height: hole.bottom - hole.top },
            ]}
          />
        )}
      </>
    );
  } else {
    dims = <View style={[styles.dim, StyleSheet.absoluteFill]} />;
  }

  return (
    <View style={styles.overlay}>
      {dims}

      {arrow ? (
        <View style={[styles.arrow, { left: arrow.left, top: arrow.top }]}>
          <Ionicons name={arrow.icon} size={ARROW - 4} color="#fff" />
        </View>
      ) : null}

      <View
        style={[styles.bubble, { left: bubbleLeft, top: bubbleTop, width: bubbleWidth }]}
        onLayout={(e) => setBubbleHeight(e.nativeEvent.layout.height)}
        accessibilityViewIsModal
        // The browser puts the focus on the first thing that takes it; not on "Skip all tips".
        tabIndex={-1}
      >
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.text}>{step.text}</Text>
        <View style={styles.footer}>
          <Text style={styles.count}>{total > 1 ? `${position} of ${total}` : ""}</Text>
          <View style={styles.buttons}>
            {last ? null : (
              <Pressable onPress={onSkip} hitSlop={10} accessibilityRole="button">
                <Text style={styles.skip}>Skip all tips</Text>
              </Pressable>
            )}
            <Pressable style={styles.next} onPress={onNext} accessibilityRole="button">
              <Text style={styles.nextText}>{last ? "Got it" : "Next"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    overlay: { flex: 1 },
    dim: { position: "absolute", backgroundColor: "rgba(23, 15, 43, 0.74)" },
    ring: { position: "absolute", borderWidth: 2.5, borderColor: "#E3B8FF", borderRadius: 3 },
    arrow: { position: "absolute", width: ARROW, height: ARROW, alignItems: "center", justifyContent: "center" },
    bubble: {
      position: "absolute",
      padding: 18,
      gap: 8,
      borderRadius: 20,
      backgroundColor: p.raisedCard,
      outlineStyle: "solid",
      outlineWidth: 0,
    },
    title: { fontSize: 17, fontWeight: "800", color: p.raisedText },
    text: { fontSize: 14, lineHeight: 20, color: p.raisedText },
    footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
    count: { fontSize: 12, fontWeight: "600", color: p.raisedText },
    buttons: { flexDirection: "row", alignItems: "center", gap: 18 },
    skip: { fontSize: 13, fontWeight: "700", color: p.raisedText },
    next: { paddingVertical: 9, paddingHorizontal: 22, borderRadius: 18, backgroundColor: p.buttonBg },
    nextText: { fontSize: 14, fontWeight: "700", color: p.buttonText },
  });
}

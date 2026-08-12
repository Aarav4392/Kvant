import { useMemo } from "react";
import { useWindowDimensions } from "react-native";

import { breakpoints } from "@/src/theme";

export type Breakpoint = "xs" | "sm" | "md" | "lg" | "xl";

const ORDER: Breakpoint[] = ["xs", "sm", "md", "lg", "xl"];

export type ResponsiveValues<T> = Partial<Record<Breakpoint, T>> & { xs: T };

export type Responsive = {
  width: number;
  height: number;
  bp: Breakpoint;
  /** Phone-sized viewport (or a very narrow desktop window). */
  isCompact: boolean;
  /** Tablet / small laptop. */
  isMedium: boolean;
  /** Desktop: enough room for a persistent sidebar and multi-column grids. */
  isWide: boolean;
  /** Short viewport — landscape phones. Used to trim vertical padding. */
  isShort: boolean;
  /** Horizontal page padding for the current width. */
  gutter: number;
  /** Picks the value for the current breakpoint, falling back downwards. */
  select: <T>(values: ResponsiveValues<T>) => T;
};

function breakpointFor(width: number): Breakpoint {
  if (width >= breakpoints.xl) return "xl";
  if (width >= breakpoints.lg) return "lg";
  if (width >= breakpoints.md) return "md";
  if (width >= breakpoints.sm) return "sm";
  return "xs";
}

/**
 * Viewport-driven layout info. Backed by useWindowDimensions so it tracks
 * browser resizes and device rotation instead of freezing at first render.
 */
export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const bp = breakpointFor(width);
    const index = ORDER.indexOf(bp);

    const select = <T,>(values: ResponsiveValues<T>): T => {
      for (let i = index; i >= 0; i--) {
        const value = values[ORDER[i]];
        if (value !== undefined) return value as T;
      }
      return values.xs;
    };

    return {
      width,
      height,
      bp,
      isCompact: width < breakpoints.md,
      isMedium: width >= breakpoints.md && width < breakpoints.lg,
      isWide: width >= breakpoints.lg,
      isShort: height < 680,
      gutter: select({ xs: 16, sm: 20, md: 28, lg: 32 }),
      select,
    };
  }, [width, height]);
}

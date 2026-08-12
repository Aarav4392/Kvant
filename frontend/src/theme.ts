// Design tokens for Kvant (Neo-Brutalist Pastel)
import { Platform } from "react-native";

export const colors = {
  bg: "#FFFDF8",
  surface: "#FFFFFF",
  primary: "#FFD35A",
  secondary: "#A8E6CF",
  accent: "#D1C4E9",
  coral: "#FF8A65",
  textPrimary: "#0F172A",
  textSecondary: "#475569",
  border: "#0F172A",
  muted: "#F1F5F9",
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

// Neo-brutalist hard shadow simulated via offset View
export const shadowOffset = { x: 4, y: 4 };

export const fontFamily = {
  heading: "System",
  body: "System",
};

// Width breakpoints (dp). Everything below `md` is treated as a phone.
export const breakpoints = {
  sm: 480,
  md: 768,
  lg: 1024,
  xl: 1280,
};

// Max content widths. Screens center their content inside these so the layout
// stays readable on desktop instead of stretching edge to edge.
export const layout = {
  // Dashboards and card grids.
  wide: 1120,
  // Chat transcript.
  chat: 880,
  // Long-form reading (generated study guides, deck detail).
  reading: 820,
  // Forms and single-column flows.
  form: 560,
  // Minimum comfortable size for a tappable control.
  touchTarget: 44,
  // Sidebar shown instead of the tab bar on desktop.
  sideNav: 232,
};

// Smallest width a grid item may shrink to before the row wraps. Used with
// flexWrap so grids reflow by available space rather than by breakpoint.
export const gridMin = {
  action: 150,
  tile: 140,
  card: 300,
};

/**
 * Web-only style patch (cursor, transitions, outlines). Typed as `any` because
 * these properties exist in react-native-web but not in React Native's types.
 */
export const web = (style: Record<string, unknown>): any =>
  Platform.OS === "web" ? style : undefined;

export const pointer = web({ cursor: "pointer" });

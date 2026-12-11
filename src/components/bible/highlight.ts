export type HighlightColor = "yellow" | "green" | "blue" | "pink" | "purple";

export const HIGHLIGHT_COLORS: Record<HighlightColor, { bg: string; border: string }> = {
  yellow: { bg: "#FEF999", border: "#F4EE93" },
  green:  { bg: "#DEFFC6", border: "#D1F6B5" },
  blue:   { bg: "#C8DDF8", border: "#A8C8F0" },
  pink:   { bg: "#FFD6E7", border: "#F5B3CC" },
  purple: { bg: "#C2C4FF", border: "#B6B8FC" },
};

export const HIGHLIGHT_COLOR_ORDER: HighlightColor[] = ["yellow", "green", "blue", "pink", "purple"];

export const SELECTED_BG = "#C8DDF8";
